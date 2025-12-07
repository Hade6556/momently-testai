// Plan Selection Handler (Stripe disabled - direct to dashboard)
// Initialize plan selection when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Handle all pricing buttons
    const pricingButtons = document.querySelectorAll('.pricing-button');
    
    pricingButtons.forEach(button => {
        button.addEventListener('click', function(e) {
            e.preventDefault();
            
            // Get plan ID from button data attribute
            const planId = this.getAttribute('data-plan');
            
            // If no plan ID, try to determine from button context
            let planIdToUse = planId;
            if (!planIdToUse) {
                const card = this.closest('.pricing-card-wrapper, .pricing-card');
                if (card) {
                    const title = card.querySelector('.pricing-plan-title');
                    if (title) {
                        const titleText = title.textContent.trim();
                        if (titleText.includes('1 Animated Memory')) {
                            planIdToUse = '1';
                        } else if (titleText.includes('5 Animated Memories')) {
                            planIdToUse = '5';
                        } else if (titleText.includes('10 Animated Memories')) {
                            planIdToUse = '10';
                        }
                    }
                }
            }
            
            if (!planIdToUse) {
                console.error('Plan ID not found for button');
                alert('Error: Could not find plan information. Please try again.');
                return;
            }
            
            // Store selected plan ID
            sessionStorage.setItem('selectedPlanId', planIdToUse);
            
            // Disable button to prevent multiple clicks
            this.disabled = true;
            const originalText = this.textContent;
            this.textContent = 'Loading...';
            
            // Redirect directly to dashboard (Stripe checkout disabled)
            window.location.href = `/dashboard?payment=success&planId=${planIdToUse}`;
        });
    });
});
