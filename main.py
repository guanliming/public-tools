import os
import uuid
import asyncio
from pathlib import Path
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from starlette.requests import Request
from pdf2docx import Converter

app = FastAPI(title="PDF Tools", description="个人PDF工具集")

BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads"
STATIC_DIR = BASE_DIR / "static"
TEMPLATES_DIR = BASE_DIR / "templates"

UPLOAD_DIR.mkdir(exist_ok=True)
STATIC_DIR.mkdir(exist_ok=True)
TEMPLATES_DIR.mkdir(exist_ok=True)

app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
templates = Jinja2Templates(directory=str(TEMPLATES_DIR))


def cleanup_file(file_path: Path):
    try:
        if file_path.exists():
            file_path.unlink()
    except Exception:
        pass


async def cleanup_file_async(file_path: Path):
    await asyncio.to_thread(cleanup_file, file_path)


def pdf_to_docx(pdf_path: Path, docx_path: Path) -> bool:
    try:
        cv = Converter(str(pdf_path))
        cv.convert(str(docx_path), start=0, end=None)
        cv.close()
        return docx_path.exists()
    except Exception as e:
        print(f"PDF转换错误: {e}")
        return False


@app.get("/", response_class=HTMLResponse)
async def index(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})


@app.post("/api/pdf-to-word")
async def pdf_to_word(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="没有上传文件")
    
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="请上传PDF文件")
    
    file_id = str(uuid.uuid4())
    pdf_path = UPLOAD_DIR / f"{file_id}.pdf"
    docx_path = UPLOAD_DIR / f"{file_id}.docx"
    
    def save_file(path: Path, data: bytes):
        with open(str(path), "wb") as f:
            f.write(data)
    
    try:
        content = await file.read()
        await asyncio.to_thread(save_file, pdf_path, content)
        
        success = await asyncio.to_thread(pdf_to_docx, pdf_path, docx_path)
        
        if not success:
            raise HTTPException(status_code=500, detail="PDF转换失败")
        
        return {
            "success": True,
            "file_id": file_id,
            "filename": file.filename.replace('.pdf', '.docx')
        }
    except HTTPException:
        await cleanup_file_async(pdf_path)
        await cleanup_file_async(docx_path)
        raise
    except Exception as e:
        await cleanup_file_async(pdf_path)
        await cleanup_file_async(docx_path)
        raise HTTPException(status_code=500, detail=f"处理失败: {str(e)}")
    finally:
        await cleanup_file_async(pdf_path)


@app.get("/api/download/{file_id}")
async def download_file(file_id: str):
    docx_path = UPLOAD_DIR / f"{file_id}.docx"
    
    if not docx_path.exists():
        raise HTTPException(status_code=404, detail="文件不存在或已过期")
    
    return FileResponse(
        path=str(docx_path),
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        filename=f"{file_id}.docx"
    )


@app.post("/api/cleanup/{file_id}")
async def cleanup_downloaded_file(file_id: str):
    docx_path = UPLOAD_DIR / f"{file_id}.docx"
    await cleanup_file_async(docx_path)
    return {"success": True}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
