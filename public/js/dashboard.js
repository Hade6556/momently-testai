// Dashboard functionality
document.addEventListener('DOMContentLoaded', function() {
    // Plan credits mapping (how many generations each plan allows)
    const PLAN_CREDITS = {
        '1': 1,  // 1 Animated Memory plan = 1 generation
        '5': 5,  // 5 Animated Memories plan = 5 generations
        '10': 10 // 10 Animated Memories plan = 10 generations
    };
    
    // Persistent storage functions
    function getUserId() {
        let userId = localStorage.getItem('userId');
        if (!userId) {
            userId = 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            localStorage.setItem('userId', userId);
        }
        return userId;
    }
    
    function saveVideoToHistory(videoData) {
        try {
            let videos = JSON.parse(localStorage.getItem('userVideos') || '[]');
            videos.unshift({
                ...videoData,
                savedAt: new Date().toISOString()
            });
            // Keep only last 50 videos
            videos = videos.slice(0, 50);
            localStorage.setItem('userVideos', JSON.stringify(videos));
        } catch (error) {
            console.error('Error saving video to history:', error);
        }
    }
    
    function loadVideoHistory() {
        try {
            return JSON.parse(localStorage.getItem('userVideos') || '[]');
        } catch (error) {
            console.error('Error loading video history:', error);
            return [];
        }
    }
    
    // Initialize or get remaining credits
    function initializeCredits(planId) {
        if (!planId || !PLAN_CREDITS[planId]) {
            return 0;
        }
        
        const maxCredits = PLAN_CREDITS[planId];
        const remainingCredits = sessionStorage.getItem('remainingCredits');
        
        // If credits haven't been initialized, set them to max
        if (remainingCredits === null) {
            sessionStorage.setItem('remainingCredits', maxCredits.toString());
            sessionStorage.setItem('maxCredits', maxCredits.toString());
            return maxCredits;
        }
        
        return parseInt(remainingCredits, 10);
    }
    
    // Check for payment success and get planId from URL
    const urlParams = new URLSearchParams(window.location.search);
    let planSelected = null;
    
    if (urlParams.get('payment') === 'success') {
        // Get planId and session_id from URL parameters
        const planId = urlParams.get('planId') || sessionStorage.getItem('selectedPlanId') || '1';
        const sessionId = urlParams.get('session_id');
        
        planSelected = planId;
        
        // Verify payment with Stripe if session_id is present (async function)
        if (sessionId) {
            (async () => {
                try {
                    console.log(`💳 Verifying payment session: ${sessionId}`);
                    
                    const verifyResponse = await fetch('/api/verify-payment', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({ sessionId: sessionId })
                    });
                    
                    const verifyData = await verifyResponse.json();
                    
                    if (verifyResponse.ok && verifyData.success) {
                        console.log(`✅ Payment verified for plan ${planId}`);
                        
                        // Store payment info in localStorage
                        const paymentInfo = {
                            sessionId: sessionId,
                            customerEmail: verifyData.email || null,
                            verifiedAt: new Date().toISOString()
                        };
                        localStorage.setItem('paymentInfo', JSON.stringify(paymentInfo));
                        localStorage.setItem('paymentSessionId', sessionId);
                        
                        if (verifyData.email) {
                            localStorage.setItem('customerEmail', verifyData.email);
                        }
                    } else {
                        console.warn(`⚠️ Payment verification failed:`, verifyData.error || verifyData.message);
                        // Continue anyway - payment might still be valid but verification failed
                    }
                } catch (error) {
                    console.error('Error verifying payment:', error);
                    // Continue anyway - don't block user if verification fails
                }
            })();
        }
        
        // Initialize credits for the selected plan
        const maxCredits = PLAN_CREDITS[planId] || 1;
        sessionStorage.setItem('planSelected', planId);
        sessionStorage.setItem('remainingCredits', maxCredits.toString());
        sessionStorage.setItem('maxCredits', maxCredits.toString());
        
        // Store plan info in localStorage for persistence
        const planInfo = {
            planId: planId,
            selectedAt: new Date().toISOString(),
            sessionId: sessionId || null
        };
        localStorage.setItem('planSelected', planId);
        localStorage.setItem('planInfo', JSON.stringify(planInfo));
        
        console.log(`✅ Plan ${planId} selected with ${maxCredits} credits`);
        
        // Clean up URL
        window.history.replaceState({}, document.title, window.location.pathname);
    } else {
        // Check localStorage first for persistent plan data
        const storedPlan = localStorage.getItem('planSelected');
        const storedPlanInfo = localStorage.getItem('planInfo');
        
        if (storedPlan) {
            planSelected = storedPlan;
            const maxCredits = PLAN_CREDITS[planSelected] || 1;
            sessionStorage.setItem('planSelected', planSelected);
            sessionStorage.setItem('remainingCredits', maxCredits.toString());
            sessionStorage.setItem('maxCredits', maxCredits.toString());
        } else if (storedPlanInfo) {
            try {
                const planInfo = JSON.parse(storedPlanInfo);
                planSelected = planInfo.planId || localStorage.getItem('planSelected');
                if (planSelected) {
                    const maxCredits = PLAN_CREDITS[planSelected] || 1;
                    sessionStorage.setItem('planSelected', planSelected);
                    sessionStorage.setItem('remainingCredits', maxCredits.toString());
                    sessionStorage.setItem('maxCredits', maxCredits.toString());
                }
            } catch (e) {
                console.error('Error restoring plan info:', e);
            }
        }
        
        // Fallback to sessionStorage
        if (!planSelected) {
            planSelected = sessionStorage.getItem('planSelected');
        }
    }
    
    // Free generation check function
    function getFreeGenerationUsed() {
        return localStorage.getItem('freeGenerationUsed') === 'true';
    }
    
    function setFreeGenerationUsed() {
        localStorage.setItem('freeGenerationUsed', 'true');
    }
    
    function hasFreeGeneration() {
        return !getFreeGenerationUsed();
    }
    
    // If no plan selected, allow FREE generation (with watermark)
    if (!planSelected) {
        // Always allow free generation - video will have watermark
        console.log('✅ Free generation mode (video will have watermark)');
        sessionStorage.setItem('remainingCredits', '999'); // Unlimited free generations
        sessionStorage.setItem('maxCredits', '999');
        sessionStorage.setItem('usingFreeGeneration', 'true'); // This adds watermark
    }
    
    // User has selected a plan - proceed with normal dashboard functionality
    // Initialize credits for the purchased plan
    const remainingCredits = initializeCredits(planSelected);
    
    // Update credits display
    updateCreditsDisplay();
    
    // Check if we have files from index.html upload
    const uploadJobId = sessionStorage.getItem('uploadJobId');
    const uploadedFileNames = JSON.parse(sessionStorage.getItem('uploadedFiles') || '[]');
    const firstImageDataUrl = sessionStorage.getItem('firstImageDataUrl');
    
    // Function to update credits display
    function updateCreditsDisplay() {
        const remainingCredits = parseInt(sessionStorage.getItem('remainingCredits') || '0', 10);
        const maxCredits = parseInt(sessionStorage.getItem('maxCredits') || '0', 10);
        
        // Create or update credits display element
        let creditsDisplay = document.getElementById('credits-display');
        if (!creditsDisplay) {
            creditsDisplay = document.createElement('div');
            creditsDisplay.id = 'credits-display';
            creditsDisplay.className = 'dashboard-credits-display';
            const rightArea = document.querySelector('.dashboard-upload-right');
            if (rightArea) {
                const subtitle = rightArea.querySelector('.dashboard-subtitle');
                if (subtitle) {
                    subtitle.insertAdjacentElement('afterend', creditsDisplay);
                }
            }
        }
        
        creditsDisplay.textContent = `${remainingCredits}/${maxCredits}`;
        
        // Update generate button state
        const generateBtn = document.querySelector('.dashboard-generate-btn');
        if (generateBtn) {
            if (remainingCredits <= 0) {
                generateBtn.disabled = true;
                generateBtn.querySelector('span').textContent = 'No credits remaining';
                generateBtn.style.opacity = '0.5';
            } else {
                generateBtn.disabled = false;
                generateBtn.querySelector('span').textContent = 'Generate my video';
                generateBtn.style.opacity = '';
            }
        }
    }
    
    
    // Plan selection buttons are now handled by stripe-checkout.js
    // They will redirect to Stripe checkout for payment
    // After successful payment, user returns with ?payment=success and planSelected is set
    
    
    // Drag and drop upload zone
    const uploadZone = document.getElementById('uploadZone');
    const fileInput = document.getElementById('dashboard-file-input');
    const imageGrid = document.getElementById('imageGrid');
    let uploadedFiles = [];
    let currentJobId = uploadJobId || null;
    
    if (!fileInput) {
        console.error('Dashboard file input not found!');
    } else {
        console.log('Dashboard file input found');
    }
    
    if (!uploadZone) {
        console.error('Upload zone not found!');
    } else {
        console.log('Upload zone found');
    }
    
    // Click to upload
    if (uploadZone && fileInput) {
        uploadZone.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            console.log('Dashboard upload zone clicked');
            fileInput.click();
        });
    }
    
    // Drag and drop handlers
    uploadZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadZone.classList.add('drag-over');
    });
    
    uploadZone.addEventListener('dragleave', () => {
        uploadZone.classList.remove('drag-over');
    });
    
    uploadZone.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadZone.classList.remove('drag-over');
        const files = Array.from(e.dataTransfer.files).filter(file => 
            file.type.startsWith('image/')
        );
        if (files.length > 0) {
            handleFiles(files);
        }
    });
    
    // File input change
    fileInput.addEventListener('change', (e) => {
        const files = Array.from(e.target.files);
        if (files.length > 0) {
            handleFiles(files);
        }
        // Reset input so same file can be selected again
        fileInput.value = '';
    });
    
    // Handle multiple files
    async function handleFiles(files) {
        if (files.length > 10) {
            alert('Maximum 10 images allowed. Please select 10 or fewer images.');
            return;
        }
        
        // Hide upload zone, show image grid
        uploadZone.style.display = 'none';
        imageGrid.style.display = 'grid';
        
        // Create image items for each file
        imageGrid.innerHTML = '';
        uploadedFiles = [];
        
        // Upload all files first
        try {
            const formData = new FormData();
            files.forEach(file => {
                formData.append('photos', file);
            });
            
            const response = await fetch('/api/upload', {
                method: 'POST',
                body: formData
            });
            
            const data = await response.json();
            
            if (response.ok) {
                currentJobId = data.jobId;
                console.log(`[Dashboard] Uploaded ${files.length} files, jobId: ${currentJobId}`);
                
                // Create image previews (show only first image)
                for (let i = 0; i < files.length; i++) {
                    const file = files[i];
                    const item = document.createElement('div');
                    item.className = 'dashboard-image-item';
                    
                    // Only show first image
                    if (i > 0) {
                        item.style.display = 'none';
                    }
                    
                    const container = document.createElement('div');
                    container.className = 'dashboard-image-container';
                    
                    // Create img element to maintain aspect ratio
                    const img = document.createElement('img');
                    img.className = 'dashboard-image-preview';
                    img.alt = 'Uploaded image';
                    
                    // Display image preview
                    const reader = new FileReader();
                    reader.onload = (e) => {
                        img.src = e.target.result;
                    };
                    reader.readAsDataURL(file);
                    
                    // Add "upload another" text below
                    const uploadAnother = document.createElement('p');
                    uploadAnother.className = 'dashboard-upload-another-text';
                    uploadAnother.textContent = 'Upload another';
                    
                    container.appendChild(img);
                    container.appendChild(uploadAnother);
                    item.appendChild(container);
                    imageGrid.appendChild(item);
                    
                    // Make container clickable to upload another image
                    container.addEventListener('click', () => {
                        fileInput.click();
                    });
                    
                    uploadedFiles[i] = {
                        file: file,
                        jobId: currentJobId
                    };
                }
                
                // Update waiting time
                updateWaitingTime(files.length);
                
                showNotification(`${files.length} image(s) uploaded successfully!`, 'success');
            } else {
                throw new Error(data.error || 'Upload failed');
            }
        } catch (error) {
            console.error('Upload error:', error);
            alert('Failed to upload images: ' + error.message);
            uploadZone.style.display = 'block';
            imageGrid.style.display = 'none';
        }
    }
    
    // Update waiting time
    function updateWaitingTime(imageCount) {
        const waitingTimeElement = document.querySelector('.dashboard-waiting-time');
        if (waitingTimeElement) {
            const totalMinutes = (imageCount * 2) + 1;
            waitingTimeElement.textContent = `Estimated waiting time ${totalMinutes}min`;
        }
    }
    
    // Ensure upload zone is shown by default, image grid is hidden and empty
    uploadZone.style.display = 'block';
    imageGrid.style.display = 'none';
    imageGrid.innerHTML = ''; // Clear any placeholder content
    
    // Only show images if we have valid uploaded image data
    if (firstImageDataUrl && firstImageDataUrl.startsWith('data:image')) {
        uploadZone.style.display = 'none';
        imageGrid.style.display = 'grid';
        
        // Create first image item
        imageGrid.innerHTML = '';
        const item = document.createElement('div');
        item.className = 'dashboard-image-item';
        
        const container = document.createElement('div');
        container.className = 'dashboard-image-container';
        
        // Create img element to maintain aspect ratio
        const img = document.createElement('img');
        img.className = 'dashboard-image-preview';
        img.alt = 'Uploaded image';
        img.src = firstImageDataUrl;
        
        // Verify image loads successfully, otherwise show upload zone
        img.onerror = () => {
            console.error('[Dashboard] Failed to load image');
            uploadZone.style.display = 'block';
            imageGrid.style.display = 'none';
        };
        
        // Add "upload another" text below
        const uploadAnother = document.createElement('p');
        uploadAnother.className = 'dashboard-upload-another-text';
        uploadAnother.textContent = 'Upload another';
        
        container.appendChild(img);
        container.appendChild(uploadAnother);
        item.appendChild(container);
        imageGrid.appendChild(item);
        
        // Make container clickable to upload another image
        container.addEventListener('click', () => {
            fileInput.click();
        });
        
        uploadedFiles[0] = {
            fileName: uploadedFileNames[0],
            jobId: uploadJobId
        };
        
        updateWaitingTime(uploadedFileNames.length);
        
        setTimeout(() => {
            sessionStorage.removeItem('firstImageDataUrl');
        }, 1000);
    }
    
    // Show notification function
    function showNotification(message, type) {
        const notification = document.createElement('div');
        notification.className = `dashboard-notification dashboard-notification-${type}`;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.classList.add('show');
        }, 10);
        
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => {
                notification.remove();
            }, 300);
        }, 3000);
    }
    
    // Generate button
    const generateBtn = document.querySelector('.dashboard-generate-btn');
    generateBtn.addEventListener('click', async () => {
        const uploadedCount = uploadedFiles.filter(f => f !== undefined).length;
        
        if (uploadedCount === 0) {
            alert('Please upload at least one image');
            return;
        }
        
        // Check if we have a valid jobId
        if (!currentJobId) {
            alert('Please upload images first');
            return;
        }
        
        // Always allow generation - free users get watermark, paid users don't
        startVideoGeneration();
    });
    
    // Function to create and show progress bar
    function showProgressBar() {
        // Remove existing progress bar if any
        const existingProgress = document.getElementById('generation-progress-container');
        if (existingProgress) {
            existingProgress.remove();
        }
        
        const rightArea = document.querySelector('.dashboard-upload-right');
        const generateBtn = document.querySelector('.dashboard-generate-btn');
        
        // Create progress container
        const progressContainer = document.createElement('div');
        progressContainer.id = 'generation-progress-container';
        progressContainer.style.cssText = 'margin-top: 20px; width: 100%;';
        
        // Create progress bar wrapper
        const progressWrapper = document.createElement('div');
        progressWrapper.style.cssText = 'width: 100%; background: #f0f0f0; border-radius: 12px; overflow: hidden; height: 12px; margin-bottom: 12px; box-shadow: inset 0 2px 4px rgba(0,0,0,0.1);';
        
        // Create progress bar fill
        const progressBar = document.createElement('div');
        progressBar.id = 'generation-progress-bar';
        progressBar.style.cssText = 'height: 100%; background: linear-gradient(90deg, #007bff, #0056b3); width: 0%; transition: width 0.5s ease; border-radius: 12px; box-shadow: 0 2px 4px rgba(0,123,255,0.3);';
        
        // Create progress text
        const progressText = document.createElement('div');
        progressText.id = 'generation-progress-text';
        progressText.style.cssText = 'text-align: center; color: #333; font-size: 15px; margin-top: 10px; font-weight: 500;';
        progressText.textContent = 'Starting generation...';
        
        progressWrapper.appendChild(progressBar);
        progressContainer.appendChild(progressWrapper);
        progressContainer.appendChild(progressText);
        
        // Insert after generate button
        generateBtn.parentNode.insertBefore(progressContainer, generateBtn.nextSibling);
        
        return { progressBar, progressText };
    }
    
    // Function to update progress bar
    function updateProgressBar(progress, status) {
        const progressBar = document.getElementById('generation-progress-bar');
        const progressText = document.getElementById('generation-progress-text');
        
        if (!progressBar || !progressText) return;
        
        const percentage = Math.max(0, Math.min(100, progress || 0));
        progressBar.style.width = `${percentage}%`;
        
        if (status === 'processing') {
            if (percentage === 0) {
                progressText.textContent = 'Initializing...';
            } else if (percentage < 20) {
                progressText.textContent = `Processing images... ${Math.round(percentage)}%`;
            } else if (percentage < 50) {
                progressText.textContent = `Converting to video... ${Math.round(percentage)}%`;
            } else if (percentage < 80) {
                progressText.textContent = `Generating animation... ${Math.round(percentage)}%`;
            } else if (percentage < 100) {
                progressText.textContent = `Finalizing video... ${Math.round(percentage)}%`;
            } else {
                progressText.textContent = 'Almost done...';
            }
        } else if (status === 'completed') {
            progressBar.style.width = '100%';
            progressText.textContent = 'Video ready!';
        } else if (status === 'failed') {
            progressBar.style.background = '#dc3545';
            progressText.textContent = 'Generation failed';
        }
    }
    
    // Function to hide progress bar
    function hideProgressBar() {
        const progressContainer = document.getElementById('generation-progress-container');
        if (progressContainer) {
            progressContainer.remove();
        }
    }
    
    // Function to start video generation
    async function startVideoGeneration() {
        // Verify the jobId exists on the server
        try {
            const statusResponse = await fetch(`/api/status/${currentJobId}`);
            if (!statusResponse.ok) {
                console.warn(`[Dashboard] Job ${currentJobId} not found on server`);
                alert('Upload session expired. Please upload images again.');
                return;
            }
        } catch (error) {
            console.error(`[Dashboard] Error checking job status:`, error);
            alert('Error verifying upload. Please try uploading again.');
            return;
        }
        
        const generateBtn = document.querySelector('.dashboard-generate-btn');
        // Disable button and show loading
        generateBtn.disabled = true;
        const originalText = generateBtn.querySelector('span').textContent;
        generateBtn.querySelector('span').textContent = 'Generating...';
        
        // Show progress bar immediately
        showProgressBar();
        updateProgressBar(0, 'processing');
        
        console.log(`[Dashboard] Starting generation with jobId: ${currentJobId}`);
        
        try {
            // Check if using free generation
            const usingFreeGeneration = sessionStorage.getItem('usingFreeGeneration') === 'true';
            
            // Payment info is optional (not required for free generation or when Stripe is disabled)
            let paymentSessionId = null;
            let customerEmail = null;
            
            if (!usingFreeGeneration) {
                // Only require payment if not using free generation
                const paymentInfo = JSON.parse(localStorage.getItem('paymentInfo') || '{}');
                paymentSessionId = paymentInfo.sessionId || localStorage.getItem('paymentSessionId') || null;
                customerEmail = paymentInfo.customerEmail || null;
            }
            
            // Start video generation (single clips only)
            const response = await fetch('/api/generate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    jobId: currentJobId,
                    videoType: 'single',
                    paymentSessionId: paymentSessionId,
                    customerEmail: customerEmail,
                    isFreeGeneration: usingFreeGeneration // Add watermark for free videos
                })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                // Start with immediate visible progress
                updateProgressBar(3, 'processing');
                setTimeout(() => updateProgressBar(8, 'processing'), 800);
                setTimeout(() => updateProgressBar(12, 'processing'), 1500);
                pollJobStatus(currentJobId, generateBtn, originalText);
            } else {
                throw new Error(data.error || 'Generation failed');
            }
        } catch (error) {
            console.error('Generation error:', error);
            updateProgressBar(0, 'failed');
            setTimeout(() => {
                hideProgressBar();
                alert('Failed to start generation: ' + error.message);
                generateBtn.disabled = false;
                generateBtn.querySelector('span').textContent = originalText;
            }, 2000);
        }
    }
    
    async function pollJobStatus(jobId, button, originalText) {
        let lastProgress = 0;
        let stuckProgressCount = 0;
        const statusInterval = setInterval(async () => {
            try {
                const response = await fetch(`/api/status/${jobId}`);
                const data = await response.json();
                
                if (data.status === 'completed') {
                    clearInterval(statusInterval);
                    
                    // Force progress to 100%
                    lastProgress = 100;
                    updateProgressBar(100, 'completed');
                    
                    // Save video to history
                    if (data.videoUrl) {
                        saveVideoToHistory({
                            jobId: jobId,
                            videoUrl: data.videoUrl,
                            createdAt: new Date().toISOString()
                        });
                    }
                    
                    // Check if this was a free generation
                    const usingFreeGeneration = sessionStorage.getItem('usingFreeGeneration') === 'true';
                    if (usingFreeGeneration) {
                        // Mark free generation as used
                        localStorage.setItem('freeGenerationUsed', 'true');
                        sessionStorage.removeItem('usingFreeGeneration');
                        console.log('✅ Free generation used');
                    }
                    
                    // Decrement credits after successful generation
                    const remainingCredits = parseInt(sessionStorage.getItem('remainingCredits') || '0', 10);
                    const newCredits = Math.max(0, remainingCredits - 1);
                    sessionStorage.setItem('remainingCredits', newCredits.toString());
                    
                    // Update credits display
                    updateCreditsDisplay();
                    
                    // Hide progress bar after a moment
                    setTimeout(() => {
                        hideProgressBar();
                    }, 2000);
                    
                    // Show video preview on the left using video URL
                    if (data.videoUrl) {
                        showVideoPreview(data.videoUrl, jobId);
                    }
                    
                    // Update button to download
                    button.disabled = false;
                    button.querySelector('span').textContent = 'Download Video';
                    
                    // Remove any inline opacity styles
                    button.style.opacity = '';
                    
                    // Change button style for download mode
                    button.classList.add('dashboard-download-mode');
                    const icon = button.querySelector('.dashboard-generate-icon');
                    if (icon) {
                        icon.outerHTML = `<svg class="dashboard-generate-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M21 15V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V15M7 10L12 15M12 15L17 10M12 15V3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>`;
                    }
                    
                    button.onclick = () => {
                        handleVideoDownload(jobId, data.videoUrl);
                    };
                    
                    // Refresh My Videos section
                    showMyVideosSection();
                    
                    // Show different message for free vs paid
                    if (data.hasWatermark || data.isFreeGeneration) {
                        showNotification('🎉 Your free video is ready! It includes a small watermark. Get more videos without watermark →', 'success');
                        // Show upgrade prompt after a delay
                        setTimeout(() => {
                            showUpgradePrompt();
                        }, 3000);
                    } else {
                        showNotification(`Video generation completed! ${newCredits > 0 ? `${newCredits} generation${newCredits > 1 ? 's' : ''} remaining.` : 'No credits remaining.'}`, 'success');
                    }
                } else if (data.status === 'failed') {
                    clearInterval(statusInterval);
                    updateProgressBar(lastProgress, 'failed');
                    setTimeout(() => {
                        hideProgressBar();
                        button.disabled = false;
                        button.querySelector('span').textContent = originalText;
                        showNotification('Video generation failed: ' + (data.error || 'Unknown error'), 'error');
                    }, 2000);
                } else if (data.status === 'processing' || data.status === 'uploaded') {
                    // Update progress if available
                    let currentProgress = data.progress || 0;
                    
                    // Cap progress at 95% until completed (to avoid showing 100% before completion)
                    if (currentProgress > 95) {
                        currentProgress = 95;
                    }
                    
                    // If progress hasn't changed, simulate small increments to show it's working
                    if (currentProgress === lastProgress && currentProgress > 0 && currentProgress < 95) {
                        stuckProgressCount++;
                        // After 3 polls (4.5 seconds) with no change, add small increment
                        if (stuckProgressCount >= 3) {
                            currentProgress = Math.min(lastProgress + 1, 95);
                            stuckProgressCount = 0;
                        }
                    } else {
                        stuckProgressCount = 0;
                    }
                    
                    // Smooth progress updates - ensure it doesn't go backwards
                    if (currentProgress > lastProgress) {
                        lastProgress = currentProgress;
                        updateProgressBar(currentProgress, 'processing');
                    } else if (currentProgress === 0 && lastProgress === 0) {
                        // If still at 0, show a small increment to indicate it's working
                        lastProgress = 2;
                        updateProgressBar(2, 'processing');
                    } else if (currentProgress === lastProgress && currentProgress > 0) {
                        // Progress is stuck but we're still processing - keep showing current progress
                        updateProgressBar(currentProgress, 'processing');
                    }
                    
                    // Don't update button text - progress bar shows the status
                } else {
                    // Unknown status, show minimal progress with slow increment
                    if (lastProgress < 5) {
                        lastProgress = 5;
                        updateProgressBar(5, 'processing');
                    } else if (lastProgress < 20) {
                        // Slowly increment to show something is happening
                        lastProgress = Math.min(lastProgress + 0.5, 20);
                        updateProgressBar(lastProgress, 'processing');
                    }
                }
            } catch (error) {
                console.error('Status polling error:', error);
                clearInterval(statusInterval);
                updateProgressBar(lastProgress, 'failed');
                setTimeout(() => {
                    hideProgressBar();
                    button.disabled = false;
                    button.querySelector('span').textContent = originalText;
                }, 2000);
            }
        }, 1500); // Poll every 1.5 seconds for more frequent updates
    }
    
    // Show video preview on the left side
        // Check if this was a free generation download
    function isFreeGenerationDownload(jobId) {
        // Check if user used free generation for this video
        const usedFreeGeneration = sessionStorage.getItem('usingFreeGeneration') === 'true' || 
                                   (localStorage.getItem('freeGenerationUsed') === 'true' && 
                                    !sessionStorage.getItem('planSelected'));
        
        // Also check if we haven't already collected email for this download
        const alreadyCollectedEmail = jobId && sessionStorage.getItem(`emailCollected_${jobId}`) === 'true';
        
        return usedFreeGeneration && !alreadyCollectedEmail;
    }
    
    // Handle video download - show email popup for free generation
    function handleVideoDownload(jobId, videoUrl) {
        // Check if this is a free generation download
        if (isFreeGenerationDownload(jobId)) {
            // Show email popup for free generation
            showEmailDownloadModal(jobId, videoUrl);
        } else {
            // Direct download for paid plans
            triggerVideoDownload(jobId);
        }
    }
    
    // Show email popup modal
    function showEmailDownloadModal(jobId, videoUrl) {
        const modal = document.getElementById('emailDownloadModal');
        const form = document.getElementById('emailDownloadForm');
        const emailInput = document.getElementById('emailInput');
        const errorMsg = document.getElementById('emailModalError');
        const closeBtn = document.getElementById('emailModalClose');
        const submitBtn = form.querySelector('button[type="submit"]');
        
        // Reset form
        form.reset();
        errorMsg.style.display = 'none';
        modal.style.display = 'flex';
        
        // Close button handler
        closeBtn.onclick = () => {
            modal.style.display = 'none';
        };
        
        // Overlay click to close
        modal.querySelector('.email-modal-overlay').onclick = () => {
            modal.style.display = 'none';
        };
        
        // Form submission
        form.onsubmit = async (e) => {
            e.preventDefault();
            
            const email = emailInput.value.trim();
            
            if (!email) {
                errorMsg.textContent = 'Please enter your email address';
                errorMsg.style.display = 'block';
                return;
            }
            
            // Validate email format
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) {
                errorMsg.textContent = 'Please enter a valid email address';
                errorMsg.style.display = 'block';
                return;
            }
            
            // Disable submit button
            submitBtn.disabled = true;
            submitBtn.querySelector('span').textContent = 'Submitting...';
            errorMsg.style.display = 'none';
            
            try {
                // Save email and video link to Supabase
                const response = await fetch('/api/save-free-download', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        email: email,
                        videoUrl: videoUrl || `/api/download/${jobId}`,
                        jobId: jobId
                    })
                });
                
                const data = await response.json();
                
                if (response.ok && data.success) {
                    console.log('✅ Email and video link saved to Supabase');
                    
                    // Mark that we've collected email for this specific download
                    sessionStorage.setItem(`emailCollected_${jobId}`, 'true');
                    
                    // Close modal
                    modal.style.display = 'none';
                    
                    // Trigger download
                    triggerVideoDownload(jobId);
                } else {
                    throw new Error(data.error || data.details || 'Failed to save email');
                }
            } catch (error) {
                console.error('Error saving email:', error);
                errorMsg.textContent = error.message || 'Failed to save email. Please try again.';
                errorMsg.style.display = 'block';
                submitBtn.disabled = false;
                submitBtn.querySelector('span').textContent = 'Submit & Download';
            }
        };
    }
    
    // Trigger actual video download
    function triggerVideoDownload(jobId) {
        const generateBtn = document.querySelector('.dashboard-generate-btn');
        
        if (generateBtn) {
            generateBtn.disabled = true;
            const span = generateBtn.querySelector('span');
            const originalText = span.textContent;
            span.textContent = 'Downloading...';
            
            // Create download link
            const link = document.createElement('a');
            link.href = `/api/download/${jobId}`;
            link.download = `momently-video-${jobId}.mp4`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            setTimeout(() => {
                if (generateBtn) {
                    generateBtn.disabled = false;
                    span.textContent = 'Download Complete!';
                    setTimeout(() => {
                        span.textContent = originalText;
                    }, 2000);
                }
            }, 1000);
        } else {
            // Fallback if button not found
            const link = document.createElement('a');
            link.href = `/api/download/${jobId}`;
            link.download = `momently-video-${jobId}.mp4`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    }

function showVideoPreview(videoUrl, jobId) {
        // Hide upload zone and image grid
        uploadZone.style.display = 'none';
        imageGrid.style.display = 'none';
        
        // Create video preview container
        const videoContainer = document.createElement('div');
        videoContainer.className = 'dashboard-video-preview';
        videoContainer.innerHTML = `
            <div class="video-preview-wrapper">
                <video class="dashboard-video-element" controls autoplay muted>
                    <source src="${videoUrl}" type="video/mp4">
                    Your browser does not support the video tag.
                </video>
            </div>
            <div class="dashboard-video-actions">
                <button class="dashboard-upload-another-btn" id="uploadAnotherBtn">
                    <span>Create Another Video</span>
                </button>
            </div>
        `;
        
        // Insert video preview into the left upload area
        const leftArea = document.querySelector('.dashboard-upload-left');
        const waitingTime = document.querySelector('.dashboard-waiting-time');
        if (waitingTime) {
            waitingTime.style.display = 'none';
        }
        
        // Remove existing video preview if any
        const existingPreview = leftArea.querySelector('.dashboard-video-preview');
        if (existingPreview) {
            existingPreview.remove();
        }
        
        leftArea.appendChild(videoContainer);
        
        // Add click handler for "Upload another image" button
        const uploadAnotherBtn = document.getElementById('uploadAnotherBtn');
        if (uploadAnotherBtn) {
            uploadAnotherBtn.addEventListener('click', () => {
                // Reset dashboard state
                uploadedFiles = [];
                currentJobId = null;
                
                // Clear session storage
                sessionStorage.removeItem('uploadJobId');
                sessionStorage.removeItem('uploadedFiles');
                sessionStorage.removeItem('firstImageDataUrl');
                
                // Remove video preview
                videoContainer.remove();
                
                // Show upload zone again
                uploadZone.style.display = 'block';
                imageGrid.style.display = 'none';
                
                // Reset generate button
                const generateBtn = document.querySelector('.dashboard-generate-btn');
                if (generateBtn) {
                    generateBtn.disabled = false;
                    generateBtn.querySelector('span').textContent = 'Generate my video';
                    generateBtn.classList.remove('dashboard-download-mode');
                    
                    // Reset icon back to generate icon if it's an SVG (download icon)
                    const icon = generateBtn.querySelector('.dashboard-generate-icon');
                    if (icon && (icon.tagName === 'SVG' || icon.tagName === 'svg')) {
                        icon.outerHTML = '<img src="/media/generate.svg" alt="Generate" class="dashboard-generate-icon">';
                    }
                    
                    generateBtn.onclick = null; // Remove previous download handler
                }
                
                // Show waiting time
                if (waitingTime) {
                    waitingTime.style.display = 'block';
                    waitingTime.textContent = 'Estimated waiting time 3min';
                }
                
                // Reset file input
                fileInput.value = '';
            });
        }
    }
    
    // Show "My Videos" section
    function showMyVideosSection() {
        const videos = loadVideoHistory();
        if (videos.length === 0) {
            // Remove section if no videos
            const existingSection = document.getElementById('my-videos-section');
            if (existingSection) {
                existingSection.remove();
            }
            return;
        }
        
        // Create or update "My Videos" section
        let myVideosSection = document.getElementById('my-videos-section');
        if (!myVideosSection) {
            myVideosSection = document.createElement('div');
            myVideosSection.id = 'my-videos-section';
            myVideosSection.className = 'my-videos-section';
            myVideosSection.innerHTML = `
                <h3 class="my-videos-title">My Videos</h3>
                <div class="my-videos-grid" id="myVideosGrid"></div>
            `;
            
            const rightArea = document.querySelector('.dashboard-upload-right');
            if (rightArea) {
                rightArea.appendChild(myVideosSection);
            }
        }
        
        const grid = document.getElementById('myVideosGrid');
        if (grid) {
            grid.innerHTML = videos.map((video, index) => `
                <div class="my-video-item">
                    <video class="my-video-thumbnail" src="${video.videoUrl}" muted preload="metadata"></video>
                    <div class="my-video-actions">
                        <a href="${video.videoUrl}" download="momently-video-${video.jobId || index}.mp4" class="my-video-download">Download</a>
                    </div>
                </div>
            `).join('');
        }
    }
    
    // Load and display video history on page load
    showMyVideosSection();
    
    // Show upgrade prompt for free users
    function showUpgradePrompt() {
        // Check if prompt already exists
        if (document.getElementById('upgradePrompt')) return;
        
        const prompt = document.createElement('div');
        prompt.id = 'upgradePrompt';
        prompt.className = 'upgrade-prompt';
        prompt.innerHTML = `
            <div class="upgrade-prompt-content">
                <button class="upgrade-prompt-close" onclick="this.parentElement.parentElement.remove()">×</button>
                <h3>❤️ Love your video?</h3>
                <p>Get more memory videos <strong>without watermark</strong> and save up to 50%!</p>
                <div class="upgrade-prompt-buttons">
                    <a href="/pricing" class="upgrade-prompt-btn upgrade-prompt-btn-primary">
                        Get More Videos →
                    </a>
                    <button class="upgrade-prompt-btn upgrade-prompt-btn-secondary" onclick="this.parentElement.parentElement.parentElement.remove()">
                        Maybe Later
                    </button>
                </div>
            </div>
        `;
        
        document.body.appendChild(prompt);
        
        // Animate in
        setTimeout(() => {
            prompt.classList.add('show');
        }, 10);
    }
});
