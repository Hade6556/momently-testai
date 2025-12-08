// Free Generation Management
function getFreeGenerationUsed() {
    return localStorage.getItem('freeGenerationUsed') === 'true';
}

function setFreeGenerationUsed() {
    localStorage.setItem('freeGenerationUsed', 'true');
}

function hasFreeGeneration() {
    return !getFreeGenerationUsed();
}

// Update free generation indicator text
function updateFreeGenerationIndicator() {
    const indicator = document.getElementById('free-generation-indicator');
    if (indicator) {
        if (hasFreeGeneration()) {
            indicator.textContent = '1 free video generation left';
            indicator.classList.remove('no-free');
        } else {
            indicator.textContent = 'Free generation used - choose a plan to continue';
            indicator.classList.add('no-free');
        }
    }
}

// Hamburger Menu Toggle
document.addEventListener('DOMContentLoaded', function() {
    // Update free generation indicator on page load
    updateFreeGenerationIndicator();
    const mobileMenuToggle = document.querySelector('.mobile-menu-toggle');
    const nav = document.querySelector('.nav');
    
    if (mobileMenuToggle && nav) {
        mobileMenuToggle.addEventListener('click', function() {
            this.classList.toggle('active');
            nav.classList.toggle('active');
        });
        
        // Close menu when clicking on a nav link
        const navLinks = nav.querySelectorAll('.nav-link, .btn-primary');
        navLinks.forEach(link => {
            link.addEventListener('click', function() {
                mobileMenuToggle.classList.remove('active');
                nav.classList.remove('active');
            });
        });
        
        // Close menu when clicking outside
        document.addEventListener('click', function(event) {
            if (!nav.contains(event.target) && !mobileMenuToggle.contains(event.target)) {
                mobileMenuToggle.classList.remove('active');
                nav.classList.remove('active');
            }
        });
    }
});

// FAQ Accordion functionality
document.addEventListener('DOMContentLoaded', function() {
    const faqItems = document.querySelectorAll('.faq-item');
    
    faqItems.forEach(item => {
        const question = item.querySelector('.faq-question');
        const answer = item.querySelector('.faq-answer');
        const toggle = item.querySelector('.faq-toggle');
        
        question.addEventListener('click', () => {
            const isActive = answer.classList.contains('active');
            
            // Close all other FAQ items
            faqItems.forEach(otherItem => {
                if (otherItem !== item) {
                    otherItem.querySelector('.faq-answer').classList.remove('active');
                    otherItem.querySelector('.faq-toggle').textContent = '+';
                }
            });
            
            // Toggle current item
            if (isActive) {
                answer.classList.remove('active');
                toggle.textContent = '+';
            } else {
                answer.classList.add('active');
                toggle.textContent = '-';
            }
        });
    });
    
    // Handle image errors - mark as missing
    const images = document.querySelectorAll('img');
    images.forEach(img => {
        img.addEventListener('error', function() {
            this.style.display = 'none';
            const placeholder = document.createElement('div');
            placeholder.className = 'missing-image';
            placeholder.textContent = 'Missing Image';
            placeholder.style.width = this.width || '100px';
            placeholder.style.height = this.height || '100px';
            placeholder.style.minWidth = '100px';
            placeholder.style.minHeight = '100px';
            this.parentNode.insertBefore(placeholder, this);
        });
    });
    
    // Video play/pause functionality
    const playPauseButtons = document.querySelectorAll('.example-play-pause');
    playPauseButtons.forEach((button, index) => {
        const video = button.parentElement.querySelector('.example-video');
        const playIcon = button.querySelector('.play-icon');
        const pauseIcon = button.querySelector('.pause-icon');
        
        button.addEventListener('click', () => {
            if (video.paused) {
                // Pause all other videos
                document.querySelectorAll('.example-video').forEach(v => {
                    if (v !== video) {
                        v.pause();
                        const otherButton = v.parentElement.querySelector('.example-play-pause');
                        const otherPlayIcon = otherButton.querySelector('.play-icon');
                        const otherPauseIcon = otherButton.querySelector('.pause-icon');
                        otherPlayIcon.style.display = 'block';
                        otherPauseIcon.style.display = 'none';
                    }
                });
                
                video.play();
                playIcon.style.display = 'none';
                pauseIcon.style.display = 'block';
            } else {
                video.pause();
                playIcon.style.display = 'block';
                pauseIcon.style.display = 'none';
            }
        });
        
        // Update icon when video ends
        video.addEventListener('ended', () => {
            playIcon.style.display = 'block';
            pauseIcon.style.display = 'none';
        });
    });
    
    // Auto-scroll reviews with infinite loop
    const reviewsContainer = document.querySelector('.reviews-scroll-container');
    const reviewsGrid = document.querySelector('.reviews-grid');
    if (reviewsContainer && reviewsGrid) {
        // Clone all reviews to create seamless infinite scroll
        const reviews = reviewsGrid.querySelectorAll('.review-card');
        const reviewCards = Array.from(reviews);
        
        // Duplicate all reviews
        reviewCards.forEach(card => {
            const clone = card.cloneNode(true);
            reviewsGrid.appendChild(clone);
        });
        
        // Calculate width of one review card + gap
        const firstCard = reviewsContainer.querySelector('.review-card');
        const cardWidth = firstCard ? firstCard.offsetWidth + 20 : 420; // 20px gap
        
        // Start from 2nd review (index 1)
        let currentIndex = 1;
        const totalCards = reviewCards.length;
        const scrollAmount = cardWidth;
        
        // Scroll to 2nd review initially
        reviewsContainer.scrollLeft = scrollAmount;
        
        const scroll = () => {
            currentIndex++;
            
            // Calculate scroll position
            const scrollPosition = currentIndex * scrollAmount;
            
            // When we've scrolled past all original reviews, reset to start
            if (currentIndex >= totalCards) {
                currentIndex = 0;
                // Instantly jump to start (no animation)
                reviewsContainer.scrollLeft = 0;
                // Then continue with smooth scroll
                setTimeout(() => {
                    currentIndex = 1;
                    reviewsContainer.scrollTo({
                        left: scrollAmount,
                        behavior: 'smooth'
                    });
                }, 50);
            } else {
                reviewsContainer.scrollTo({
                    left: scrollPosition,
                    behavior: 'smooth'
                });
            }
        };
        
        // Scroll every 5 seconds
        setInterval(scroll, 5000);
    }
});

// Notification function (global scope so it can be used everywhere)
function showNotification(message, type = 'error') {
    // Remove existing notifications
    const existing = document.querySelector('.page-notification');
    if (existing) {
        existing.remove();
    }
    
    const notification = document.createElement('div');
    notification.className = `page-notification page-notification-${type}`;
    notification.textContent = message;
    document.body.appendChild(notification);
    
    // Trigger animation
    setTimeout(() => {
        notification.classList.add('show');
    }, 10);
    
    // Remove after 5 seconds
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => {
            notification.remove();
        }, 300);
    }, 5000);
}

// CTA Button File Upload Functionality
document.addEventListener('DOMContentLoaded', function() {
    const ctaButtons = document.querySelectorAll('.btn-upload, .btn-primary, .btn-primary-large');
    let fileInput = null;
    
    // Create hidden file input
    function createFileInput() {
        if (fileInput && document.body.contains(fileInput)) {
            return fileInput;
        }
        
        // Remove old file input if it exists
        if (fileInput && fileInput.parentNode) {
            fileInput.parentNode.removeChild(fileInput);
        }
        
        fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = 'image/jpeg,image/jpg,image/png,image/heic';
        fileInput.multiple = true;
        fileInput.style.display = 'none';
        fileInput.style.position = 'absolute';
        fileInput.style.visibility = 'hidden';
        
        fileInput.addEventListener('change', async (e) => {
            const files = Array.from(e.target.files);
            
            if (files.length === 0) {
                return;
            }
            
            if (files.length > 10) {
                showNotification('Maximum 10 photos allowed. Please select 10 or fewer photos.', 'error');
                return;
            }
            
            // Check file size (4MB = 4 * 1024 * 1024 bytes)
            const maxFileSize = 4 * 1024 * 1024; // 4MB
            const oversizedFiles = files.filter(file => file.size > maxFileSize);
            
            if (oversizedFiles.length > 0) {
                const fileNames = oversizedFiles.map(f => f.name).join(', ');
                showNotification(`The following files exceed the 4MB limit: ${fileNames}. Please compress or resize them.`, 'error');
                return;
            }
            
            // Show loading state
            ctaButtons.forEach(btn => {
                btn.disabled = true;
                btn.style.opacity = '0.7';
                btn.style.cursor = 'wait';
                const span = btn.querySelector('span');
                if (span) {
                    const originalText = span.textContent;
                    span.textContent = 'Uploading...';
                    span.setAttribute('data-original', originalText);
                }
            });
            
            try {
                // Upload files
                const formData = new FormData();
                files.forEach(file => {
                    formData.append('photos', file);
                });
                
                const response = await fetch('/api/upload', {
                    method: 'POST',
                    body: formData
                });
                
                // Check if response is OK and is JSON
                let data;
                const contentType = response.headers.get('content-type');
                if (contentType && contentType.includes('application/json')) {
                    data = await response.json();
                } else {
                    // Server returned HTML (error page) instead of JSON
                    const text = await response.text();
                    throw new Error(`Upload failed (${response.status}): Server returned an error page`);
                }
                
                if (response.ok) {
                    // Store jobId for dashboard
                    sessionStorage.setItem('uploadJobId', data.jobId);
                    sessionStorage.setItem('uploadedFiles', JSON.stringify(files.map(f => f.name)));
                    
                    // Store data URL for first image only (for preview)
                    if (files.length > 0) {
                        const reader = new FileReader();
                        reader.onload = (e) => {
                            try {
                                // Store only the first image's data URL
                                sessionStorage.setItem('firstImageDataUrl', e.target.result);
                                // Check if free generation is available
                                if (hasFreeGeneration()) {
                                    // Redirect to dashboard for free generation
                                    window.location.href = '/dashboard';
                                } else {
                                    // Redirect to pricing page to select a plan
                                    window.location.href = '/pricing';
                                }
                            } catch (error) {
                                // Handle QuotaExceededError
                                if (error.name === 'QuotaExceededError' || error.code === 22) {
                                    showNotification('Image is too large to store. Please use a smaller image (under 4MB).', 'error');
                                    // Reset button states
                                    ctaButtons.forEach(btn => {
                                        btn.disabled = false;
                                        btn.style.opacity = '1';
                                        btn.style.cursor = 'pointer';
                                        const span = btn.querySelector('span');
                                        if (span) {
                                            const originalText = span.getAttribute('data-original');
                                            if (originalText) {
                                                span.textContent = originalText;
                                            } else if (btn.classList.contains('btn-primary')) {
                                                span.textContent = 'Try 1 time for free!';
                                            } else {
                                                span.textContent = 'Upload single or multiple images';
                                            }
                                        }
                                    });
                                } else {
                                    // Other error, still redirect but log it
                                    console.error('Error storing image:', error);
                                    window.location.href = '/dashboard';
                                }
                            }
                        };
                        reader.onerror = () => {
                            // If reading fails, still redirect
                            window.location.href = '/dashboard';
                        };
                        reader.readAsDataURL(files[0]);
                    } else {
                        // No files, just redirect
                        window.location.href = '/dashboard';
                    }
                } else {
                    throw new Error(data.error || 'Upload failed');
                }
            } catch (error) {
                console.error('Upload error:', error);
                showNotification('Failed to upload photos: ' + error.message, 'error');
                
                // Reset button states
                ctaButtons.forEach(btn => {
                    btn.disabled = false;
                    btn.style.opacity = '1';
                    btn.style.cursor = 'pointer';
                    const span = btn.querySelector('span');
                    if (span) {
                        const originalText = span.getAttribute('data-original');
                        if (originalText) {
                            span.textContent = originalText;
                        } else if (btn.classList.contains('btn-primary')) {
                            span.textContent = 'Try 1 time for free!';
                        } else {
                            span.textContent = 'Upload single or multiple images';
                        }
                    }
                });
            }
        });
        
        document.body.appendChild(fileInput);
        return fileInput;
    }
    
    // Add click handlers to all CTA buttons
    ctaButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            console.log('CTA button clicked');
            const input = createFileInput();
            if (input) {
                console.log('File input created, triggering click');
                input.click();
            } else {
                console.error('Failed to create file input');
            }
        });
    });
    
    console.log(`Found ${ctaButtons.length} CTA buttons`);
    
    // Dashboard functionality
    // Option buttons toggle
    const optionButtons = document.querySelectorAll('.dashboard-option-btn');
    optionButtons.forEach(button => {
        button.addEventListener('click', () => {
            optionButtons.forEach(btn => btn.classList.remove('dashboard-option-btn-active'));
            button.classList.add('dashboard-option-btn-active');
        });
    });
    
    // Soundtrack selection
    const soundtrackButtons = document.querySelectorAll('.dashboard-soundtrack-btn');
    soundtrackButtons.forEach(button => {
        button.addEventListener('click', () => {
            soundtrackButtons.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');
        });
    });
    
    // Image swap functionality (drag and drop or click)
    const imageItems = document.querySelectorAll('.dashboard-image-item');
    let draggedElement = null;
    
    imageItems.forEach(item => {
        item.setAttribute('draggable', 'true');
        
        item.addEventListener('dragstart', (e) => {
            draggedElement = item;
            item.style.opacity = '0.5';
        });
        
        item.addEventListener('dragend', () => {
            item.style.opacity = '1';
        });
        
        item.addEventListener('dragover', (e) => {
            e.preventDefault();
        });
        
        item.addEventListener('drop', (e) => {
            e.preventDefault();
            if (draggedElement && draggedElement !== item) {
                const temp = item.innerHTML;
                item.innerHTML = draggedElement.innerHTML;
                draggedElement.innerHTML = temp;
                
                // Update numbers
                const allItems = document.querySelectorAll('.dashboard-image-item');
                allItems.forEach((imgItem, index) => {
                    const number = imgItem.querySelector('.dashboard-image-number');
                    if (number) {
                        number.textContent = index + 1;
                    }
                });
            }
        });
    });
});

