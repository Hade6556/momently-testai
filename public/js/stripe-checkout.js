// Plan Selection Handler with Stripe Checkout
// Initialize plan selection when DOM is loaded
document.addEventListener('DOMContentLoaded', async function() {
    // Load Stripe publishable key from config
    let stripePublishableKey = null;
    try {
        const configResponse = await fetch('/api/config');
        const config = await configResponse.json();
        stripePublishableKey = config.stripePublishableKey;
        
        if (!stripePublishableKey) {
            console.warn('⚠️ Stripe publishable key not configured. Stripe checkout may not work.');
        }
    } catch (error) {
        console.error('Error loading Stripe config:', error);
    }
    // Handle all pricing buttons (both old and new class names)
    const pricingButtons = document.querySelectorAll('.pricing-button, .pricing-card-btn');
    
    pricingButtons.forEach(button => {
        button.addEventListener('click', async function(e) {
            e.preventDefault();
            
            // Get plan ID and price ID from button data attributes
            const planId = this.getAttribute('data-plan');
            const priceId = this.getAttribute('data-price-id');
            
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
            
            if (!priceId) {
                console.error('Price ID not found for button');
                alert('Error: Could not find pricing information. Please try again.');
                return;
            }
            
            // Store selected plan ID
            sessionStorage.setItem('selectedPlanId', planIdToUse);
            
            // Disable button to prevent multiple clicks
            this.disabled = true;
            const originalText = this.textContent;
            this.textContent = 'Loading...';
            
            try {
                // Create Stripe checkout session
                const response = await fetch('/api/create-checkout-session', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        priceId: priceId,
                        planId: planIdToUse,
                        cancelUrl: window.location.pathname + window.location.search
                    })
                });
                
                const data = await response.json();
                
                if (!response.ok) {
                    // Provide more detailed error message
                    let errorMessage = 'Failed to create checkout session';
                    if (data.details) {
                        errorMessage = data.details;
                    } else if (data.error) {
                        errorMessage = data.error;
                    }
                    
                    // Add helpful context
                    if (data.details && data.details.includes('STRIPE_SECRET_KEY')) {
                        errorMessage = 'Payment system is not configured. Please contact support.';
                    } else if (data.code === 'resource_missing') {
                        errorMessage = 'Invalid pricing information. Please refresh the page and try again.';
                    }
                    
                    throw new Error(errorMessage);
                }
                
                // Redirect to Stripe Checkout using session ID
                if (data.sessionId) {
                    // Use Stripe.js if available, otherwise redirect directly
                    if (typeof Stripe !== 'undefined') {
                        // Use the publishable key loaded from config
                        if (!stripePublishableKey) {
                            throw new Error('Stripe publishable key is not configured. Please set STRIPE_PUBLISHABLE_KEY in your environment variables.');
                        }
                        
                        const stripe = Stripe(stripePublishableKey);
                        
                        stripe.redirectToCheckout({
                            sessionId: data.sessionId
                        }).then(function(result) {
                            if (result.error) {
                                throw new Error(result.error.message);
                            }
                        }).catch(function(error) {
                            console.error('Stripe redirect error:', error);
                            throw error;
                        });
                    } else {
                        // Fallback: direct redirect (shouldn't happen if Stripe.js is loaded)
                        console.warn('Stripe.js not loaded, using direct redirect');
                        window.location.href = `https://checkout.stripe.com/c/pay/${data.sessionId}`;
                    }
                } else {
                    throw new Error('No session ID returned from server');
                }
            } catch (error) {
                console.error('Stripe checkout error:', error);
                alert('Error: ' + error.message + '\n\nPlease try again or contact support if the issue persists.');
                
                // Re-enable button
                this.disabled = false;
                this.textContent = originalText;
            }
        });
    });
});
