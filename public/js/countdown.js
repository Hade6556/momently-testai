// Flash Sale Countdown Timer - 48 hours rolling countdown
(function() {
    // Get or set the countdown end time in localStorage
    function getEndTime() {
        const storedEndTime = localStorage.getItem('flashSaleEndTime');
        const now = new Date().getTime();
        
        if (storedEndTime) {
            const endTime = parseInt(storedEndTime);
            // If stored time is still in the future, use it
            if (endTime > now) {
                return endTime;
            }
        }
        
        // Set new 48-hour countdown from now
        const newEndTime = now + (48 * 60 * 60 * 1000); // 48 hours in milliseconds
        localStorage.setItem('flashSaleEndTime', newEndTime.toString());
        return newEndTime;
    }
    
    function updateCountdown() {
        const endDate = getEndTime();
        const now = new Date().getTime();
        const distance = endDate - now;
        
        const countdownElement = document.getElementById('countdown-timer');
        if (!countdownElement) {
            return;
        }
        
        if (distance > 0) {
            const hours = Math.floor(distance / (1000 * 60 * 60));
            const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((distance % (1000 * 60)) / 1000);
            
            // Format with leading zeros
            const h = hours.toString().padStart(2, '0');
            const m = minutes.toString().padStart(2, '0');
            const s = seconds.toString().padStart(2, '0');
            
            countdownElement.textContent = `${h}:${m}:${s}`;
            countdownElement.style.fontWeight = 'bold';
            
            // Add urgency styling when under 2 hours
            if (hours < 2) {
                countdownElement.style.color = '#FFD700';
                countdownElement.style.animation = 'pulse 1s infinite';
            }
        } else {
            // Reset the countdown for returning visitors
            localStorage.removeItem('flashSaleEndTime');
            countdownElement.textContent = 'EXPIRED';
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
