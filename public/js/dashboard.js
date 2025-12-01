// Dashboard functionality
document.addEventListener('DOMContentLoaded', function() {
    // Plan credits mapping (how many generations each plan allows)
    const PLAN_CREDITS = {
        '1': 1,  // 1 Animated Memory plan = 1 generation
        '5': 5,  // 5 Animated Memories plan = 5 generations
        '10': 10 // 10 Animated Memories plan = 10 generations
    };
    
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
    
    // Check for payment success
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('payment') === 'success') {
        // Mark plan as selected and reset credits to new plan's max
        const planId = sessionStorage.getItem('selectedPlanId') || '1'; // Default to plan 1
        const oldPlanId = sessionStorage.getItem('planSelected');
        sessionStorage.setItem('planSelected', planId);
        
        // If this is a new plan purchase, reset credits to the new plan's max
        // If same plan, we might want to add credits instead, but for now we reset
        const maxCredits = PLAN_CREDITS[planId] || 1;
        
        // Check if they're upgrading/changing plans or first purchase
        if (!oldPlanId || oldPlanId !== planId) {
            // New plan or first purchase - reset credits
            sessionStorage.setItem('remainingCredits', maxCredits.toString());
            sessionStorage.setItem('maxCredits', maxCredits.toString());
        } else {
            // Same plan - could add credits or reset, for now we reset
            sessionStorage.setItem('remainingCredits', maxCredits.toString());
            sessionStorage.setItem('maxCredits', maxCredits.toString());
        }
        
        // Clean up URL
        window.history.replaceState({}, document.title, window.location.pathname);
    }
    
    // Check if user has paid - REQUIRED to access dashboard
    const planSelected = sessionStorage.getItem('planSelected');
    const paywallModal = document.getElementById('paywallModal');
    const dashboardSection = document.querySelector('.dashboard-section');
    
    // If no plan selected (user hasn't paid), block dashboard access
    if (!planSelected) {
        // Hide dashboard completely
        if (dashboardSection) {
            dashboardSection.style.display = 'none';
        }
        
        // Show paywall modal
        if (paywallModal) {
            paywallModal.style.display = 'flex';
        }
        
        // Block all dashboard functionality until payment
        return; // Exit early - don't initialize dashboard features
    }
    
    // User has paid - proceed with normal dashboard functionality
    // Initialize credits for the purchased plan
    const remainingCredits = initializeCredits(planSelected);
    
    // Hide paywall if it's shown
    if (paywallModal) {
        paywallModal.style.display = 'none';
    }
    
    // Show dashboard
    if (dashboardSection) {
        dashboardSection.style.display = 'block';
    }
    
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
        
        creditsDisplay.textContent = `Remaining: ${remainingCredits} / ${maxCredits} video${maxCredits > 1 ? 's' : ''}`;
        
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
                generateBtn.style.opacity = '1';
            }
        }
    }
    
    // Function to show paywall
    function showPaywall() {
        if (paywallModal) {
            paywallModal.style.display = 'flex';
        }
    }
    
    // Function to hide paywall
    function hidePaywall() {
        if (paywallModal) {
            paywallModal.style.display = 'none';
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
    
    // Click to upload
    uploadZone.addEventListener('click', () => {
        fileInput.click();
    });
    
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
        
        // Check remaining credits
        const remainingCredits = parseInt(sessionStorage.getItem('remainingCredits') || '0', 10);
        if (remainingCredits <= 0) {
            alert('You have no remaining video generations. Please purchase a plan to continue.');
            // Show paywall
            if (paywallModal) {
                paywallModal.style.display = 'flex';
            }
            return;
        }
        
        // User has credits - proceed with generation
        startVideoGeneration();
    });
    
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
        
        console.log(`[Dashboard] Starting generation with jobId: ${currentJobId}`);
        
        try {
            // Start video generation (single clips only)
            const response = await fetch('/api/generate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    jobId: currentJobId,
                    videoType: 'single'
                })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                showNotification('Video generation started!', 'success');
                pollJobStatus(currentJobId, generateBtn, originalText);
            } else {
                throw new Error(data.error || 'Generation failed');
            }
        } catch (error) {
            console.error('Generation error:', error);
            alert('Failed to start generation: ' + error.message);
            generateBtn.disabled = false;
            generateBtn.querySelector('span').textContent = originalText;
        }
    }
    
    async function pollJobStatus(jobId, button, originalText) {
        const statusInterval = setInterval(async () => {
            try {
                const response = await fetch(`/api/status/${jobId}`);
                const data = await response.json();
                
                if (data.status === 'completed') {
                    clearInterval(statusInterval);
                    
                    // Decrement credits after successful generation
                    const remainingCredits = parseInt(sessionStorage.getItem('remainingCredits') || '0', 10);
                    const newCredits = Math.max(0, remainingCredits - 1);
                    sessionStorage.setItem('remainingCredits', newCredits.toString());
                    
                    // Update credits display
                    updateCreditsDisplay();
                    
                    // Show video preview on the left using RunwayML video URL
                    if (data.videoUrl) {
                        showVideoPreview(data.videoUrl, jobId);
                    }
                    
                    // Update button to download
                    button.disabled = false;
                    button.querySelector('span').textContent = 'Download Video';
                    button.onclick = () => {
                        // Trigger download by creating a temporary link
                        const link = document.createElement('a');
                        link.href = `/api/download/${jobId}`;
                        link.download = `momently-video-${jobId}.mp4`;
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                    };
                    
                    showNotification(`Video generation completed! ${newCredits > 0 ? `${newCredits} generation${newCredits > 1 ? 's' : ''} remaining.` : 'No credits remaining.'}`, 'success');
                } else if (data.status === 'failed') {
                    clearInterval(statusInterval);
                    button.disabled = false;
                    button.querySelector('span').textContent = originalText;
                    showNotification('Video generation failed: ' + (data.error || 'Unknown error'), 'error');
                } else if (data.progress) {
                    button.querySelector('span').textContent = `Generating... ${Math.round(data.progress)}%`;
                }
            } catch (error) {
                console.error('Status polling error:', error);
                clearInterval(statusInterval);
                button.disabled = false;
                button.querySelector('span').textContent = originalText;
            }
        }, 3000); // Poll every 3 seconds
    }
    
    // Show video preview on the left side
    function showVideoPreview(videoUrl, jobId) {
        // Hide upload zone and image grid
        uploadZone.style.display = 'none';
        imageGrid.style.display = 'none';
        
        // Create video preview container
        const videoContainer = document.createElement('div');
        videoContainer.className = 'dashboard-video-preview';
        videoContainer.innerHTML = `
            <video class="dashboard-video-element" controls>
                <source src="${videoUrl}" type="video/mp4">
                Your browser does not support the video tag.
            </video>
            <div class="dashboard-video-buttons">
                <a href="/api/download/${jobId}" class="dashboard-download-btn" download="momently-video-${jobId}.mp4">
                    <span>Download Video</span>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M21 15V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V15M7 10L12 15M12 15L17 10M12 15V3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                </a>
                <button class="dashboard-upload-another-btn" id="uploadAnotherBtn">
                    <span>Upload another image</span>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M12 15V3M12 3L8 7M12 3L16 7M4 13H20M6 17H18C19.1046 17 20 17.8954 20 19V20C20 21.1046 19.1046 22 18 22H6C4.89543 22 4 21.1046 4 20V19C4 17.8954 4.89543 17 6 17Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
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
});
