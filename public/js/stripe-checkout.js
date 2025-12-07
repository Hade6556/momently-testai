// Stripe Checkout Configuration
const STRIPE_PUBLISHABLE_KEY = 'pk_live_51SXqdOAmKe4LySE5poMKaaoyET2prwupOkR8xCSt6JDxxmQCOa3qLD45dyPd4LrhWmn2dkJ70S2B8DedCUbSqhTK005P8X6Ehy';

// Price ID mapping
const PRICE_IDS = {
    '1': 'price_1SZZGlAmKe4LySE5GTS2pK0y', // 1 Animated Memory
    '5': 'price_1SZZHHAmKe4LySE5EHneLKqF', // 5 Animated Memories
    '10': 'price_1SZZHdAmKe4LySE5GIu25s3i'  // 10 Animated Memories
};

// Initialize Stripe checkout when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Initialize Stripe
    const stripe = Stripe(STRIPE_PUBLISHABLE_KEY);
    
    // Handle all pricing buttons
    const pricingButtons = document.querySelectorAll('.pricing-button');
    
    pricingButtons.forEach(button => {
        button.addEventListener('click', async function(e) {
            e.preventDefault();
            
            // Get the price ID directly from data attribute, or fall back to plan ID mapping
            let priceId = this.getAttribute('data-price-id');
            const planId = this.getAttribute('data-plan');
            
            // If no price-id attribute, use plan ID to get price ID
            if (!priceId && planId && PRICE_IDS[planId]) {
                priceId = PRICE_IDS[planId];
            }
            
            // If still no price ID, try to determine from button context
            if (!priceId) {
                const card = this.closest('.pricing-card-wrapper, .pricing-card');
                if (card) {
                    const title = card.querySelector('.pricing-plan-title');
                    if (title) {
                        const titleText = title.textContent.trim();
                        if (titleText.includes('1 Animated Memory')) {
                            priceId = PRICE_IDS['1'];
                        } else if (titleText.includes('5 Animated Memories')) {
                            priceId = PRICE_IDS['5'];
                        } else if (titleText.includes('10 Animated Memories')) {
                            priceId = PRICE_IDS['10'];
                        }
                    }
                }
            }
            
            if (!priceId) {
                console.error('Price ID not found for button');
                alert('Error: Could not find pricing information. Please try again.');
                return;
            }
            
            // Store selected plan ID for after payment
            if (planId) {
                sessionStorage.setItem('selectedPlanId', planId);
            }
            
            // Get current job ID if available
            const jobId = sessionStorage.getItem('uploadJobId');
            
            // Disable button to prevent multiple clicks
            this.disabled = true;
            const originalText = this.textContent;
            this.textContent = 'Loading...';
            
            try {
                // Call backend to create checkout session
                const response = await fetch('/api/create-checkout-session', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        priceId: priceId,
                        planId: planId || null,
                        jobId: jobId || null,
                        cancelUrl: window.location.pathname + '?payment=cancelled',
                    }),
                });
                
                const data = await response.json();
                
                if (!response.ok) {
                    const errorMsg = data.details || data.error || 'Failed to create checkout session';
                    const errorCode = data.code ? ` (Code: ${data.code})` : '';
                    throw new Error(`${errorMsg}${errorCode}`);
                }
                
                // Redirect to Stripe Checkout using sessionId
                const { error } = await stripe.redirectToCheckout({
                    sessionId: data.sessionId,
                });
                
                if (error) {
                    console.error('Stripe checkout error:', error);
                    alert('Error starting checkout: ' + error.message);
                    this.disabled = false;
                    this.textContent = originalText;
                }
            } catch (error) {
                console.error('Checkout error:', error);
                alert('Error starting checkout: ' + error.message);
                this.disabled = false;
                this.textContent = originalText;
            }
        });
    });
});
