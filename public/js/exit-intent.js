// Exit Intent Popup - Show special offer when user tries to leave
(function() {
    let exitIntentShown = false;
    const EXIT_INTENT_COOKIE = 'exit_intent_shown';
    
    // Check if popup was already shown (using localStorage)
    if (localStorage.getItem(EXIT_INTENT_COOKIE)) {
        return; // Don't show again
    }
    
    // Get the same end time as the main countdown
    function getEndTime() {
        const storedEndTime = localStorage.getItem('flashSaleEndTime');
        const now = new Date().getTime();
        
        if (storedEndTime) {
            const endTime = parseInt(storedEndTime);
            if (endTime > now) {
                return endTime;
            }
        }
        
        const newEndTime = now + (48 * 60 * 60 * 1000);
        localStorage.setItem('flashSaleEndTime', newEndTime.toString());
        return newEndTime;
    }
    
    function showExitIntentPopup() {
        if (exitIntentShown) return;
        exitIntentShown = true;
        localStorage.setItem(EXIT_INTENT_COOKIE, 'true');
        
        // Create popup overlay
        const overlay = document.createElement('div');
        overlay.className = 'exit-intent-overlay';
        overlay.innerHTML = `
            <div class="exit-intent-popup">
                <button class="exit-intent-close" aria-label="Close">×</button>
                <div class="exit-intent-content">
                    <h2>🎁 Wait! Don't Leave Yet</h2>
                    <p class="exit-intent-subtitle">Make someone cry happy tears today</p>
                    <p class="exit-intent-text">Your special offer expires in:</p>
                    <div class="exit-intent-countdown" id="exit-countdown">Loading...</div>
                    <p class="exit-intent-cta">Join 12,847 families who've created memory videos</p>
                    <button class="exit-intent-button btn-upload">
                        Create My Video Now →
                    </button>
                    <p class="exit-intent-small">✓ First video included • ✓ No credit card required</p>
                </div>
            </div>
        `;
        
        document.body.appendChild(overlay);
        
        // Close button handler
        const closeBtn = overlay.querySelector('.exit-intent-close');
        closeBtn.addEventListener('click', () => {
            overlay.remove();
        });
        
        // Close on overlay click
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                overlay.remove();
            }
        });
        
        // Escape key to close
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') {
                overlay.remove();
            }
        });
        
        // Update countdown in popup
        function updateExitCountdown() {
            const endDate = getEndTime();
            const now = new Date().getTime();
            const distance = endDate - now;
            const countdownEl = document.getElementById('exit-countdown');
            
            if (!countdownEl) return;
            
            if (distance > 0) {
                const hours = Math.floor(distance / (1000 * 60 * 60));
                const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
                const seconds = Math.floor((distance % (1000 * 60)) / 1000);
                
                countdownEl.innerHTML = `
                    <div class="countdown-item">
                        <span class="countdown-number">${hours.toString().padStart(2, '0')}</span>
                        <span class="countdown-label">Hours</span>
                    </div>
                    <div class="countdown-item">
                        <span class="countdown-number">${minutes.toString().padStart(2, '0')}</span>
                        <span class="countdown-label">Minutes</span>
                    </div>
                    <div class="countdown-item">
                        <span class="countdown-number">${seconds.toString().padStart(2, '0')}</span>
                        <span class="countdown-label">Seconds</span>
                    </div>
                `;
            } else {
                countdownEl.textContent = 'Offer Expired';
            }
        }
        
        updateExitCountdown();
        setInterval(updateExitCountdown, 1000);
    }
    
    // Detect exit intent (mouse leaving viewport)
    document.addEventListener('mouseleave', function(e) {
        if (e.clientY <= 0 && !exitIntentShown) {
            // Small delay to make it feel natural
            setTimeout(() => {
                showExitIntentPopup();
            }, 300);
        }
    });
    
    // Also show on pricing page after 30 seconds if no interaction
    if (window.location.pathname === '/pricing') {
        let pricingTimer = setTimeout(() => {
            // Only show if user hasn't scrolled much (not engaged)
            if (window.scrollY < 200 && !exitIntentShown) {
                showExitIntentPopup();
            }
        }, 30000);
        
        // Clear timer if user scrolls
        window.addEventListener('scroll', () => {
            clearTimeout(pricingTimer);
        });
    }
})();
