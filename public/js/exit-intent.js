// Exit Intent Popup - Show special offer when user tries to leave
(function() {
    let exitIntentShown = false;
    const EXIT_INTENT_COOKIE = 'exit_intent_shown';
    
    // Check if popup was already shown (using localStorage)
    if (localStorage.getItem(EXIT_INTENT_COOKIE)) {
        return; // Don't show again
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
                    <h2>🎄 Wait! Don't Miss Out!</h2>
                    <p class="exit-intent-subtitle">Get <strong>50% OFF</strong> your first video</p>
                    <p class="exit-intent-text">This Christmas sale ends in:</p>
                    <div class="exit-intent-countdown" id="exit-countdown">Loading...</div>
                    <p class="exit-intent-cta">Create the perfect gift for your family today!</p>
                    <a href="/pricing" class="exit-intent-button">
                        <span>Claim My 50% Discount</span>
                    </a>
                    <p class="exit-intent-small">No credit card required to see pricing</p>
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
        
        // Update countdown in popup
        function updateExitCountdown() {
            // Using UTC to avoid timezone issues
            const endDate = new Date(Date.UTC(2026, 0, 15, 23, 59, 59)).getTime();
            const now = new Date().getTime();
            const distance = endDate - now;
            const countdownEl = document.getElementById('exit-countdown');
            
            if (!countdownEl) return;
            
            if (distance > 0) {
                const days = Math.floor(distance / (1000 * 60 * 60 * 24));
                const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
                
                countdownEl.innerHTML = `
                    <div class="countdown-item">
                        <span class="countdown-number">${days}</span>
                        <span class="countdown-label">Days</span>
                    </div>
                    <div class="countdown-item">
                        <span class="countdown-number">${hours}</span>
                        <span class="countdown-label">Hours</span>
                    </div>
                    <div class="countdown-item">
                        <span class="countdown-number">${minutes}</span>
                        <span class="countdown-label">Minutes</span>
                    </div>
                `;
            } else {
                countdownEl.textContent = 'Sale Ended';
            }
        }
        
        updateExitCountdown();
        setInterval(updateExitCountdown, 60000);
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

