const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const fileInfo = document.getElementById('fileInfo');
const fileName = document.getElementById('fileName');
const fileSize = document.getElementById('fileSize');
const btnRemove = document.getElementById('btnRemove');
const progressContainer = document.getElementById('progressContainer');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const resultContainer = document.getElementById('resultContainer');
const errorContainer = document.getElementById('errorContainer');
const errorMessage = document.getElementById('errorMessage');
const btnDownload = document.getElementById('btnDownload');
const btnConvertAnother = document.getElementById('btnConvertAnother');
const btnRetry = document.getElementById('btnRetry');

let currentFile = null;
let currentFileId = null;

function formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function showElement(element) {
    element.style.display = 'block';
}

function hideElement(element) {
    element.style.display = 'none';
}

function resetUI() {
    currentFile = null;
    currentFileId = null;
    fileInput.value = '';
    hideElement(fileInfo);
    hideElement(progressContainer);
    hideElement(resultContainer);
    hideElement(errorContainer);
    showElement(uploadArea);
    progressFill.style.width = '0%';
}

function handleFileSelect(file) {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
        showError('请上传PDF文件');
        return;
    }

    if (file.size > 10 * 1024 * 1024) {
        showError('文件大小不能超过10MB');
        return;
    }

    currentFile = file;
    fileName.textContent = file.name;
    fileSize.textContent = formatFileSize(file.size);
    
    hideElement(uploadArea);
    showElement(fileInfo);
    
    startConversion();
}

function showError(message) {
    errorMessage.textContent = message;
    hideElement(uploadArea);
    hideElement(fileInfo);
    hideElement(progressContainer);
    hideElement(resultContainer);
    showElement(errorContainer);
}

async function startConversion() {
    if (!currentFile) return;

    hideElement(fileInfo);
    showElement(progressContainer);
    
    let progress = 0;
    const progressInterval = setInterval(() => {
        progress += Math.random() * 5;
        if (progress > 90) progress = 90;
        progressFill.style.width = progress + '%';
        progressText.textContent = '正在转换中...';
    }, 200);

    try {
        const formData = new FormData();
        formData.append('file', currentFile);

        const response = await fetch('/api/pdf-to-word', {
            method: 'POST',
            body: formData
        });

        clearInterval(progressInterval);
        progressFill.style.width = '100%';
        progressText.textContent = '转换完成';

        if (response.ok) {
            const data = await response.json();
            currentFileId = data.file_id;
            
            setTimeout(() => {
                hideElement(progressContainer);
                showElement(resultContainer);
            }, 500);
        } else {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.detail || '转换失败');
        }
    } catch (error) {
        clearInterval(progressInterval);
        showError(error.message || '网络错误，请重试');
    }
}

function downloadFile() {
    if (!currentFileId) return;
    
    const link = document.createElement('a');
    link.href = `/api/download/${currentFileId}`;
    link.download = currentFile.name.replace('.pdf', '.docx');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    setTimeout(() => {
        fetch(`/api/cleanup/${currentFileId}`, { method: 'POST' });
    }, 1000);
}

uploadArea.addEventListener('click', () => {
    fileInput.click();
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files.length > 0) {
        handleFileSelect(e.target.files[0]);
    }
});

uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        handleFileSelect(e.dataTransfer.files[0]);
    }
});

btnRemove.addEventListener('click', (e) => {
    e.stopPropagation();
    resetUI();
});

btnDownload.addEventListener('click', downloadFile);

btnConvertAnother.addEventListener('click', resetUI);

btnRetry.addEventListener('click', resetUI);
