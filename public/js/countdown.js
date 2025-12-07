// Christmas Sale Countdown Timer
(function() {
    function updateCountdown() {
        // Set end date to January 15, 2026 at 11:59 PM UTC (extended sale)
        // Using UTC to avoid timezone issues
        const endDate = new Date(Date.UTC(2026, 0, 15, 23, 59, 59)).getTime();
        const now = new Date().getTime();
        const distance = endDate - now;
        
        const countdownElement = document.getElementById('countdown-timer');
        if (!countdownElement) {
            // Element not found yet, try again later
            return;
        }
        
        if (distance > 0) {
            const days = Math.floor(distance / (1000 * 60 * 60 * 24));
            const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((distance % (1000 * 60)) / 1000);
            
            if (days > 0) {
                countdownElement.textContent = `(${days}d ${hours}h ${minutes}m left)`;
            } else if (hours > 0) {
                countdownElement.textContent = `(${hours}h ${minutes}m ${seconds}s left)`;
            } else {
                countdownElement.textContent = `(${minutes}m ${seconds}s left)`;
            }
            
            countdownElement.style.fontWeight = 'bold';
            countdownElement.style.animation = 'pulse 2s infinite';
        } else {
            countdownElement.textContent = '(Sale Ended)';
            countdownElement.style.opacity = '0.7';
        }
    }
    
    // Update immediately and then every second
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            updateCountdown();
            setInterval(updateCountdown, 1000);
        });
    } else {
        updateCountdown();
        setInterval(updateCountdown, 1000);
    }
})();

