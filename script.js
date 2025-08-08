document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const durationSlider = document.getElementById('duration');
    const durationValue = document.getElementById('duration-value');
    const handUpload = document.getElementById('hand-upload');
    const handPointerSetter = document.getElementById('hand-pointer-setter');
    const handPreviewCanvas = document.getElementById('hand-preview-canvas');
    const handPreviewCtx = handPreviewCanvas.getContext('2d');
    const overlayColorPicker = document.getElementById('overlay-color');
    const mainImageUpload = document.getElementById('main-image-upload');
    const createVideoBtn = document.getElementById('create-video-btn');
    const resetBtn = document.getElementById('reset-btn');
    const drawInstruction = document.getElementById('draw-instruction');
    const workspacePlaceholder = document.getElementById('workspace-placeholder');
    const canvasWrapper = document.querySelector('.canvas-wrapper');
    const loadingIndicator = document.getElementById('loading-indicator');
    const loadingText = document.getElementById('loading-text');

    // Canvases
    const bgCanvas = document.getElementById('bg-canvas');
    const bgCtx = bgCanvas.getContext('2d');
    const drawingCanvas = document.getElementById('drawing-canvas');
    const drawingCtx = drawingCanvas.getContext('2d');
    const overlayCanvas = document.getElementById('overlay-canvas');
    const overlayCtx = overlayCanvas.getContext('2d');
    const handCanvas = document.getElementById('hand-canvas');
    const handCtx = handCanvas.getContext('2d');
    const exportCanvas = document.getElementById('export-canvas');
    const exportCtx = exportCanvas.getContext('2d');

    // Video Preview Modal Elements
    const videoPreviewModal = document.getElementById('video-preview-modal');
    const videoPreview = document.getElementById('video-preview');
    const downloadVideoBtn = document.getElementById('download-video-btn');
    const closeModalBtn = document.getElementById('close-modal-btn');

    // State Management
    let state = {
        handImage: null,
        handPointer: { x: 0, y: 0 },
        mainImage: null,
        maskPoints: [],
        isDrawing: false,
        isMaskReady: false,
        isAnimationRunning: false,
        videoBlobUrl: null,
    };

    function updateUIState() {
        if (state.handImage && state.handPointer.x > 0) {
            step2.style.opacity = '1'; step2.style.pointerEvents = 'auto';
        } else {
            step2.style.opacity = '0.5'; step2.style.pointerEvents = 'none';
        }
        createVideoBtn.disabled = !(state.handImage && state.mainImage && state.isMaskReady && !state.isAnimationRunning);
    }
    
    // EVENT HANDLERS
    durationSlider.addEventListener('input', (e) => {
        durationValue.textContent = `${e.target.value}s`;
    });
    durationValue.textContent = `${durationSlider.value}s`;

    handUpload.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                state.handImage = new Image();
                state.handImage.onload = () => {
                    handPointerSetter.style.display = 'block';
                    const aspectRatio = state.handImage.width / state.handImage.height;
                    handPreviewCanvas.width = handPointerSetter.offsetWidth - 10;
                    handPreviewCanvas.height = handPreviewCanvas.width / aspectRatio;
                    handPreviewCtx.drawImage(state.handImage, 0, 0, handPreviewCanvas.width, handPreviewCanvas.height);
                    alert('Click vào ảnh bàn tay vừa tải lên để chọn vị trí đầu bút vẽ.');
                };
                state.handImage.src = event.target.result;
            };
            reader.readAsDataURL(file);
        }
    });

    handPreviewCanvas.addEventListener('click', (e) => {
        const rect = handPreviewCanvas.getBoundingClientRect();
        const scaleX = state.handImage.width / handPreviewCanvas.width;
        const scaleY = state.handImage.height / handPreviewCanvas.height;
        state.handPointer = { x: e.offsetX * scaleX, y: e.offsetY * scaleY };
        
        handPreviewCtx.clearRect(0, 0, handPreviewCanvas.width, handPreviewCanvas.height);
        handPreviewCtx.drawImage(state.handImage, 0, 0, handPreviewCanvas.width, handPreviewCanvas.height);
        handPreviewCtx.strokeStyle = 'red';
        handPreviewCtx.lineWidth = 2;
        handPreviewCtx.beginPath();
        handPreviewCtx.moveTo(e.offsetX - 10, e.offsetY);
        handPreviewCtx.lineTo(e.offsetX + 10, e.offsetY);
        handPreviewCtx.moveTo(e.offsetX, e.offsetY - 10);
        handPreviewCtx.lineTo(e.offsetX, e.offsetY + 10);
        handPreviewCtx.stroke();
        
        updateUIState();
    });

    function handleMainImage(file) {
        if (!file.type.startsWith('image/')) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            state.mainImage = new Image();
            state.mainImage.onload = () => {
                workspacePlaceholder.style.display = 'none';
                canvasWrapper.style.display = 'block';
                setupCanvases();
                drawInstruction.style.display = 'block';
                updateUIState();
            };
            state.mainImage.src = event.target.result;
        };
        reader.readAsDataURL(file);
    }

    mainImageUpload.addEventListener('change', (e) => handleMainImage(e.target.files[0]));
    
    document.addEventListener('paste', (e) => {
        if (!state.handImage || step2.style.pointerEvents === 'none') return;
        const items = e.clipboardData.items;
        for (let i = 0; i < items.length; i++) {
            if (items[i].type.indexOf('image') !== -1) {
                handleMainImage(items[i].getAsFile());
                break;
            }
        }
    });

    function setupCanvases() {
        const canvases = [bgCanvas, drawingCanvas, overlayCanvas, handCanvas, exportCanvas];
        const { width, height } = state.mainImage;
        const mainContent = document.querySelector('.main-content');
        const maxWidth = mainContent.clientWidth * 0.9;
        const maxHeight = mainContent.clientHeight * 0.9;
        
        let displayWidth = width;
        let displayHeight = height;

        if (displayWidth > maxWidth) {
            displayHeight *= maxWidth / displayWidth;
            displayWidth = maxWidth;
        }
        if (displayHeight > maxHeight) {
            displayWidth *= maxHeight / displayHeight;
            displayHeight = maxHeight;
        }
        
        canvasWrapper.style.width = `${displayWidth}px`;
        canvasWrapper.style.height = `${displayHeight}px`;

        canvases.forEach(canvas => {
            canvas.width = displayWidth;
            canvas.height = displayHeight;
        });

        bgCtx.drawImage(state.mainImage, 0, 0, displayWidth, displayHeight);
    }
    
    drawingCanvas.addEventListener('mousedown', (e) => {
        if (!state.mainImage || state.isMaskReady || state.isAnimationRunning) return;
        state.isDrawing = true;
        state.maskPoints = [];
        drawingCtx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
        const pos = getMousePos(drawingCanvas, e);
        state.maskPoints.push(pos);
        drawingCtx.strokeStyle = 'rgba(255, 0, 0, 0.7)';
        drawingCtx.lineWidth = 2;
        drawingCtx.beginPath();
        drawingCtx.moveTo(pos.x, pos.y);
    });

    drawingCanvas.addEventListener('mousemove', (e) => {
        if (!state.isDrawing) return;
        const pos = getMousePos(drawingCanvas, e);
        state.maskPoints.push(pos);
        drawingCtx.lineTo(pos.x, pos.y);
        drawingCtx.stroke();
    });

    drawingCanvas.addEventListener('mouseup', () => {
        if (!state.isDrawing) return;
        state.isDrawing = false;
        drawingCtx.closePath();
        drawingCtx.fillStyle = 'rgba(255, 0, 0, 0.2)';
        drawingCtx.fill();
        state.isMaskReady = true;
        applyOverlay(); // Gọi hàm đã sửa lỗi
        updateUIState();
    });

    function getMousePos(canvas, evt) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: evt.clientX - rect.left,
            y: evt.clientY - rect.top
        };
    }
    
    function applyOverlay() {
        if (!state.isMaskReady) return;

        // SỬA LỖI QUAN TRỌNG: Reset lại chế độ vẽ trước khi áp dụng lớp phủ.
        overlayCtx.globalCompositeOperation = 'source-over';

        overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
        overlayCtx.fillStyle = overlayColorPicker.value;
        overlayCtx.beginPath();
        if (state.maskPoints.length > 0) {
            overlayCtx.moveTo(state.maskPoints[0].x, state.maskPoints[0].y);
            for (let i = 1; i < state.maskPoints.length; i++) {
                overlayCtx.lineTo(state.maskPoints[i].x, state.maskPoints[i].y);
            }
        }
        overlayCtx.closePath();
        overlayCtx.fill();
    }
    overlayColorPicker.addEventListener('change', applyOverlay);

    // CORE FUNCTIONALITY
    createVideoBtn.addEventListener('click', () => {
        if (createVideoBtn.disabled) return;
        
        state.isAnimationRunning = true;
        updateUIState();
        loadingText.textContent = "Đang tạo video...";
        loadingIndicator.style.display = 'flex';
        drawingCtx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
        applyOverlay();
        
        startAnimationAndRecording();
    });
    
    function startAnimationAndRecording() {
        const stream = exportCanvas.captureStream(30);
        const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
        
        const chunks = [];
        recorder.ondataavailable = e => chunks.push(e.data);

        recorder.onstop = () => {
            if (state.videoBlobUrl) URL.revokeObjectURL(state.videoBlobUrl);
            const blob = new Blob(chunks, { type: 'video/webm' });
            state.videoBlobUrl = URL.createObjectURL(blob);
            
            videoPreview.src = state.videoBlobUrl;
            loadingIndicator.style.display = 'none';
            videoPreviewModal.style.display = 'flex';
        };
        
        if (state.maskPoints.length < 2) {
            recorder.start(); recorder.stop(); return;
        }

        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        state.maskPoints.forEach(p => {
            minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
            maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
        });
        
        const brushSize = Math.max(15, (maxX - minX) / 15);
        const stepY = brushSize * 0.75; 

        const scanWidth = maxX - minX;
        const scanHeight = maxY - minY;
        if (scanWidth <= 0 || scanHeight <= 0) {
            recorder.start(); recorder.stop(); return;
        }

        const numLines = Math.ceil(scanHeight / stepY);
        const totalDistance = numLines * scanWidth;
        const duration = durationSlider.value * 1000;
        
        drawFrame(minX, minY, brushSize);
        exportCtx.clearRect(0, 0, exportCanvas.width, exportCanvas.height);
        exportCtx.drawImage(bgCanvas, 0, 0);
        exportCtx.drawImage(overlayCanvas, 0, 0);
        exportCtx.drawImage(handCanvas, 0, 0);
        
        recorder.start();
        const startTime = performance.now();

        function animate(currentTime) {
            const elapsedTime = currentTime - startTime;
            let progress = elapsedTime / duration;
            if (progress >= 1) progress = 1;

            const distanceCovered = progress * totalDistance;
            const currentLineIndex = Math.floor(distanceCovered / scanWidth);

            if (currentLineIndex >= numLines) {
                progress = 1;
            } else {
                const xInProgress = distanceCovered % scanWidth;
                const eraseY = minY + currentLineIndex * stepY;
                let eraseX;

                if (currentLineIndex % 2 === 0) {
                    eraseX = minX + xInProgress;
                } else {
                    eraseX = maxX - xInProgress;
                }
                
                drawFrame(eraseX, eraseY, brushSize);
            }

            exportCtx.clearRect(0, 0, exportCanvas.width, exportCanvas.height);
            exportCtx.drawImage(bgCanvas, 0, 0);
            exportCtx.drawImage(overlayCanvas, 0, 0);
            exportCtx.drawImage(handCanvas, 0, 0);

            if (progress < 1) {
                requestAnimationFrame(animate);
            } else {
                overlayCtx.globalCompositeOperation = 'destination-out';
                overlayCtx.fillRect(minX, minY, scanWidth, scanHeight);

                handCtx.clearRect(0, 0, handCanvas.width, handCanvas.height);
                exportCtx.clearRect(0, 0, exportCanvas.width, exportCanvas.height);
                exportCtx.drawImage(bgCanvas, 0, 0);
                exportCtx.drawImage(overlayCanvas, 0, 0);
                
                recorder.stop();
            }
        }
        requestAnimationFrame(animate);
    }
    
    function drawFrame(eraseX, eraseY, brushSize) {
        overlayCtx.globalCompositeOperation = 'destination-out';
        overlayCtx.beginPath();
        overlayCtx.arc(eraseX, eraseY, brushSize, 0, Math.PI * 2);
        overlayCtx.fill();

        handCtx.clearRect(0, 0, handCanvas.width, handCanvas.height);
        if (state.handImage) {
            const displayHandWidth = 150; 
            const handAspectRatio = state.handImage.height / state.handImage.width;
            const displayHandHeight = displayHandWidth * handAspectRatio;
            const pointerXInDisplayedHand = state.handPointer.x * (displayHandWidth / state.handImage.width);
            const pointerYInDisplayedHand = state.handPointer.y * (displayHandHeight / state.handImage.height);
            const drawHandX = eraseX - pointerXInDisplayedHand;
            const drawHandY = eraseY - pointerYInDisplayedHand;
            handCtx.drawImage(state.handImage, drawHandX, drawHandY, displayHandWidth, displayHandHeight);
        }
    }

    // Video Preview Modal Logic
    downloadVideoBtn.addEventListener('click', () => {
        if (!state.videoBlobUrl) return;
        const a = document.createElement('a');
        a.href = state.videoBlobUrl;
        a.download = 'hand-drawn-video.webm';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    });

    closeModalBtn.addEventListener('click', () => {
        videoPreviewModal.style.display = 'none';
        videoPreview.pause();
        videoPreview.src = "";
        resetForNext();
    });

    // Reset Functions
    function resetForNext() {
        state.isMaskReady = false;
        state.maskPoints = [];
        state.isAnimationRunning = false;
        createVideoBtn.textContent = "Tạo Video";
        drawingCtx.clearRect(0,0,drawingCanvas.width, drawingCanvas.height);
        overlayCtx.clearRect(0,0,overlayCanvas.width, overlayCanvas.height);
        drawInstruction.style.display = 'block';
        updateUIState();
    }

    resetBtn.addEventListener('click', () => {
        window.location.reload();
    });

    updateUIState();
});