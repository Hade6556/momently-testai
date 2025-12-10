const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const { v4: uuidv4 } = require('uuid');
const axios = require('axios');
// Initialize Stripe only if API key is provided
const stripe = process.env.STRIPE_SECRET_KEY 
    ? require('stripe')(process.env.STRIPE_SECRET_KEY)
    : null;

if (!stripe) {
    console.warn('\n⚠️  WARNING: Stripe is not configured.');
    console.warn('   STRIPE_SECRET_KEY environment variable is not set.');
    console.warn('   Payment features will not work until you add it to your .env file.');
    console.warn('   Get your key from: https://dashboard.stripe.com/apikeys\n');
}

const runpodService = require('../services/runpodService');
const userStorage = require('../services/userStorage');
const emailService = require('../services/emailService');
const videoService = require('../services/videoService');

// Initialize Supabase client
let supabase = null;
try {
    const { createClient } = require('@supabase/supabase-js');
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
    
    if (supabaseUrl && supabaseKey) {
        supabase = createClient(supabaseUrl, supabaseKey);
        console.log('\n✅ [API] Supabase client initialized');
    } else {
        console.warn('\n⚠️  [API] Supabase not configured. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables are not set.');
    }
} catch (error) {
    console.warn('\n⚠️  [API] Could not initialize Supabase:', error.message);
}

const router = express.Router();

// Configure multer for file uploads - use memory storage for Vercel serverless compatibility
const upload = multer({
    storage: multer.memoryStorage(), // Store files in memory (works on Vercel)
    limits: {
        fileSize: 4 * 1024 * 1024 // 4MB limit (matching frontend validation)
    },
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|heic|webp|gif/;
        const allowedMimes = /jpeg|jpg|png|heic|webp|gif|image\//;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedMimes.test(file.mimetype);

        if (extname || mimetype) {
            return cb(null, true);
        } else {
            cb(new Error('Only image files are allowed (jpeg, jpg, png, heic, webp, gif)'));
        }
    }
});

// Store active jobs
const activeJobs = new Map();

/**
 * POST /api/upload
 * Upload photos for video generation
 */
// Handle multer errors separately
const uploadHandler = upload.array('photos', 10);

router.post('/upload', (req, res, next) => {
    uploadHandler(req, res, (err) => {
        if (err) {
            console.error('❌ [API] Multer error:', err);
            return res.status(400).json({ 
                error: 'File upload error', 
                message: err.message 
            });
        }
        next();
    });
}, async (req, res) => {
    try {
        console.log(`\n📤 [API] Upload route hit`);
        console.log(`   Method: ${req.method}`);
        console.log(`   URL: ${req.originalUrl}`);
        console.log(`   Content-Type: ${req.get('content-type')}`);
        console.log(`   Files:`, req.files ? `${req.files.length} files` : 'no files');
        
        if (!req.files || req.files.length === 0) {
            console.error('❌ [API] No files in request');
            return res.status(400).json({ error: 'No files uploaded' });
        }

        if (req.files.length > 10) {
            console.error(`❌ [API] Too many files: ${req.files.length}`);
            return res.status(400).json({ error: 'Maximum 10 photos allowed' });
        }

        const jobId = uuidv4();
        
        // Convert images to base64 immediately upon upload
        // Each file object will have: base64, originalname, mimetype, size
        const fileData = req.files.map((file, index) => {
            const base64 = file.buffer.toString('base64');
            const base64Length = base64.length;
            const originalSizeKB = (file.size / 1024).toFixed(2);
            
            console.log(`   📸 File ${index + 1}: ${file.originalname}`);
            console.log(`      Original size: ${originalSizeKB} KB`);
            console.log(`      Base64 length: ${base64Length} characters`);
            console.log(`      Base64 preview: ${base64.substring(0, 50)}...`);
            
            return {
                base64: base64,
                buffer: file.buffer, // Keep buffer for backward compatibility
                originalname: file.originalname,
                mimetype: file.mimetype,
                size: file.size,
                filename: `${uuidv4()}-${file.originalname}`
            };
        });

        // Store job information with file buffers
        activeJobs.set(jobId, {
            id: jobId,
            status: 'uploaded',
            files: fileData, // Store file objects with buffers instead of paths
            createdAt: new Date()
        });

        console.log(`\n✅ [API] Files uploaded successfully`);
        console.log(`   Job ID: ${jobId}`);
        console.log(`   File count: ${req.files.length}`);
        console.log(`   Total file size: ${fileData.reduce((sum, f) => sum + f.size, 0) / 1024} KB`);
        console.log(`   Total active jobs: ${activeJobs.size}`);

        res.json({
            jobId: jobId,
            message: 'Files uploaded successfully',
            fileCount: req.files.length,
            fileNames: fileData.map(file => file.filename)
        });
    } catch (error) {
        console.error('❌ [API] Upload error:', error);
        console.error('   Error stack:', error.stack);
        res.status(500).json({ 
            error: 'Upload failed', 
            message: error.message,
            details: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
});

/**
 * POST /api/generate
 * Generate video from uploaded photos
 */
router.post('/generate', async (req, res) => {
    const { jobId, videoType, soundtrack, paymentSessionId, customerEmail, isFreeGeneration } = req.body;

    console.log(`\n🎬 [API] Video generation request received`);
    console.log(`   Job ID: ${jobId}`);
    console.log(`   Video Type: ${videoType || 'combined'}`);
    console.log(`   Soundtrack: ${soundtrack || 'none'}`);
    console.log(`   Free Generation: ${isFreeGeneration ? 'YES (watermark will be added)' : 'NO'}`);

    if (!jobId) {
        return res.status(400).json({ error: 'Job ID is required' });
    }

    const job = activeJobs.get(jobId);
    if (!job) {
        console.error(`❌ [API] Job not found: ${jobId}`);
        return res.status(404).json({ error: 'Job not found' });
    }

    // Update job status and store payment info for later video saving
    job.status = 'processing';
    job.videoType = videoType || 'combined';
    job.soundtrack = soundtrack;
    job.isFreeGeneration = isFreeGeneration || false; // Track if this is a free generation
    if (paymentSessionId) {
        job.paymentSessionId = paymentSessionId;
        job.customerEmail = customerEmail;
    }

    // Start processing asynchronously
    processVideoGeneration(jobId, job).catch(error => {
        console.error('\n❌ VIDEO GENERATION ERROR:');
        console.error('Error message:', error.message);
        console.error('Error stack:', error.stack);
        if (error.response) {
            console.error('API Status:', error.response.status);
            console.error('API Response:', JSON.stringify(error.response.data, null, 2));
        }
        job.status = 'failed';
        job.error = error.message;
    });

    res.json({
        jobId: jobId,
        status: 'processing',
        message: 'Video generation started',
        isFreeGeneration: job.isFreeGeneration
    });
});

/**
 * GET /api/status/:jobId
 * Get job status
 */
router.get('/status/:jobId', (req, res) => {
    const { jobId } = req.params;
    const job = activeJobs.get(jobId);

    if (!job) {
        return res.status(404).json({ error: 'Job not found' });
    }

    res.json({
        jobId: job.id,
        status: job.status,
        progress: job.progress || 0,
        videoUrl: job.videoUrl || null, // Base64 data URL for preview and download
        hasWatermark: job.hasWatermark || false,
        isFreeGeneration: job.isFreeGeneration || false,
        error: job.error || null
    });
});

/**
 * GET /api/download/:jobId
 * Download the generated video
 */
/**
 * GET /api/job/:jobId/images
 * Get image URLs for a job
 */
router.get('/job/:jobId/images', async (req, res) => {
    const { jobId } = req.params;
    
    console.log(`\n📸 [API] GET /api/job/${jobId}/images`);
    console.log(`   Total active jobs: ${activeJobs.size}`);
    console.log(`   Active job IDs:`, Array.from(activeJobs.keys()));
    
    const job = activeJobs.get(jobId);
    
    if (!job) {
        console.warn(`⚠️  [API] Job not found in memory: ${jobId}`);
        console.log(`   Attempting to find files in uploads directory...`);
        
        // Fallback: Try to find files in uploads directory by checking if any files exist
        // This handles cases where server was restarted but files still exist
        try {
            const uploadDir = path.join(__dirname, '../uploads');
            const files = await fs.readdir(uploadDir);
            
            // Filter files that might belong to this job (files uploaded around the same time)
            // Since we can't match by jobId after restart, return all recent files
            if (files.length > 0) {
                const imageUrls = files
                    .filter(file => /\.(jpg|jpeg|png|heic)$/i.test(file))
                    .map(file => `/uploads/${file}`);
                
                if (imageUrls.length > 0) {
                    console.log(`✅ [API] Found ${imageUrls.length} files in uploads directory (fallback)`);
                    return res.json({ images: imageUrls.slice(0, 1) }); // Return first file
                }
            }
        } catch (error) {
            console.error(`❌ [API] Error reading uploads directory:`, error.message);
        }
        
        console.error(`❌ [API] Job not found: ${jobId}`);
        return res.status(404).json({ error: 'Job not found', jobId: jobId });
    }
    
    if (!job.files || job.files.length === 0) {
        console.error(`❌ [API] Job found but no files: ${jobId}`);
        return res.status(404).json({ error: 'Job has no files', jobId: jobId });
    }
    
    // Return image data URLs (base64 encoded for serving from memory)
    const imageUrls = job.files.map(file => {
        if (typeof file === 'string') {
            // Legacy: if it's still a file path (from old format)
            const filename = path.basename(file);
            return `/uploads/${filename}`;
        } else {
            // New format: file object with base64 or buffer
            const base64 = file.base64 || (file.buffer ? file.buffer.toString('base64') : null);
            if (base64) {
                return `data:${file.mimetype};base64,${base64}`;
            }
            return null;
        }
    }).filter(url => url !== null);
    
    console.log(`✅ [API] Returning ${imageUrls.length} image URLs for job ${jobId}`);
    res.json({ images: imageUrls });
});

router.get('/download/:jobId', async (req, res) => {
    const { jobId } = req.params;
    const job = activeJobs.get(jobId);

    if (!job) {
        return res.status(404).json({ error: 'Job not found' });
    }

    if (job.status !== 'completed' || !job.videoBase64) {
        return res.status(400).json({ error: 'Video not ready yet' });
    }

    try {
        console.log(`📥 [API] Download request for job ${jobId}`);
        console.log(`   Video base64 length: ${job.videoBase64.length} characters`);
        
        // Convert base64 to buffer
        const videoBuffer = Buffer.from(job.videoBase64, 'base64');
        
        // Set download headers
        res.setHeader('Content-Disposition', `attachment; filename="momently-video-${jobId}.mp4"`);
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Content-Length', videoBuffer.length);
        
        // Send the video buffer
        res.send(videoBuffer);
        
        console.log(`✅ [API] Video download sent for job ${jobId}`);
    } catch (error) {
        console.error(`❌ [API] Error downloading video for job ${jobId}:`, error.message);
        return res.status(500).json({ error: 'Failed to download video', details: error.message });
    }
});

/**
 * Process video generation
 */
async function processVideoGeneration(jobId, job) {
    try {
        job.progress = 5;
        console.log(`Starting video generation for job ${jobId}`);

        // Convert each photo to video using RunPod
        const totalFiles = job.files.length;
        job.videoBase64s = []; // Store base64 video strings
        
        // Base progress calculation: 5% start, 85% for processing, 10% for finalization
        const startProgress = 5;
        const processingRange = 85;
        const finalizationRange = 10;
        
        for (let i = 0; i < totalFiles; i++) {
            const file = job.files[i];
            
            // Use base64 if available, otherwise use buffer
            const imageInput = file.base64 || file;

            console.log(`Converting photo ${i + 1}/${totalFiles} to video...`);
            
            // Calculate base progress for this file
            const fileBaseProgress = startProgress + (i / totalFiles) * processingRange;
            job.progress = fileBaseProgress;
            
            // Simulate progress during API call with incremental updates
            const progressInterval = setInterval(() => {
                if (job.progress < fileBaseProgress + (processingRange / totalFiles) - 5) {
                    job.progress = Math.min(job.progress + 2, fileBaseProgress + (processingRange / totalFiles) - 5);
                }
            }, 2000); // Update every 2 seconds

            try {
                // photoToVideo accepts base64 string or file object with buffer
                const videoBase64 = await runpodService.photoToVideo(imageInput);
                
                // Clear the progress interval
                clearInterval(progressInterval);
                
                // Update progress to show this file is done
                job.progress = fileBaseProgress + (processingRange / totalFiles);
                
                // Store base64 video
                if (videoBase64) {
                    job.videoBase64s.push(videoBase64);
                }
            } catch (error) {
                clearInterval(progressInterval);
                console.error(`\n❌ ERROR converting photo ${i + 1}:`);
                console.error(`Error message:`, error.message);
                console.error(`Error stack:`, error.stack);
                if (error.response) {
                    console.error(`API Status:`, error.response.status);
                    console.error(`API Response:`, JSON.stringify(error.response.data, null, 2));
                }
                throw new Error(`Failed to convert photo ${i + 1} to video: ${error.message}`);
            }
        }

        // Finalization phase
        job.progress = 95;
        
        // Use the first video base64 for preview and download
        if (job.videoBase64s && job.videoBase64s.length > 0) {
            let videoBase64 = job.videoBase64s[0];
            
            // Add watermark for free generations
            if (job.isFreeGeneration) {
                console.log(`🎨 Adding watermark for free generation...`);
                try {
                    videoBase64 = await videoService.addWatermark(videoBase64, 'momently.photos');
                    console.log(`✅ Watermark added successfully`);
                } catch (watermarkError) {
                    console.error(`⚠️ Failed to add watermark, using original video:`, watermarkError.message);
                    // Continue with original video if watermark fails
                }
            }
            
            // Store base64 video as data URL for easy use
            job.videoBase64 = videoBase64;
            job.videoUrl = `data:video/mp4;base64,${videoBase64}`; // Data URL for preview/download
            job.hasWatermark = job.isFreeGeneration; // Track if video has watermark
            
            // Save video to user storage if we have payment session info
            if (job.paymentSessionId) {
                try {
                    const userId = await userStorage.getOrCreateUserId(job.paymentSessionId, job.customerEmail);
                    await userStorage.saveVideo(userId, {
                        jobId: jobId,
                        videoUrl: job.videoUrl,
                        thumbnail: null
                    });
                    console.log(`✅ Video saved to user storage for userId: ${userId}`);
                } catch (error) {
                    console.error('Error saving video to user storage:', error);
                    // Don't throw - video generation succeeded even if storage failed
                }
            }
        }
        
        // Complete
        job.progress = 100;
        job.status = 'completed';
        
        // Send video ready email if we have customer email
        if (job.customerEmail && job.videoUrl) {
            try {
                await emailService.sendVideoReady(job.customerEmail, job.videoUrl, jobId);
            } catch (error) {
                console.error('Error sending video ready email:', error);
                // Don't throw - video generation succeeded even if email failed
            }
        }

        console.log(`Video generation completed for job ${jobId}`);
        console.log(`Video base64 length: ${job.videoBase64 ? job.videoBase64.length : 0} characters`);

    } catch (error) {
        console.error('\n❌ VIDEO GENERATION ERROR (catch block):');
        console.error('Error message:', error.message);
        console.error('Error stack:', error.stack);
        if (error.response) {
            console.error('API Status:', error.response.status);
            console.error('API Response:', JSON.stringify(error.response.data, null, 2));
        }
        job.status = 'failed';
        job.error = error.message;
        throw error;
    }
}

/**
 * POST /api/create-checkout-session
 * Create a Stripe Checkout Session (server-side)
 */
router.post('/create-checkout-session', async (req, res) => {
    try {
        if (!stripe) {
            console.error('\n❌ [API] Stripe is not initialized');
            console.error('   STRIPE_SECRET_KEY environment variable is not set');
            return res.status(500).json({ 
                error: 'Stripe is not configured', 
                details: 'STRIPE_SECRET_KEY environment variable is not set. Please add it to your .env file.'
            });
        }
        
        const { priceId, planId, jobId } = req.body;
        
        if (!priceId) {
            console.error('\n❌ [API] Missing priceId in request');
            return res.status(400).json({ error: 'Price ID is required', details: 'No priceId provided in request body' });
        }
        
        // Log Stripe key type for debugging
        const stripeKey = process.env.STRIPE_SECRET_KEY || 'NOT SET';
        const keyType = stripeKey.startsWith('sk_test_') ? 'TEST' : stripeKey.startsWith('sk_live_') ? 'LIVE' : 'UNKNOWN';
        console.log(`\n💳 [API] Creating Stripe Checkout Session`);
        console.log(`   Stripe Key Type: ${keyType}`);
        console.log(`   Price ID: ${priceId}`);
        console.log(`   Plan ID: ${planId || 'N/A'}`);
        console.log(`   Job ID: ${jobId || 'N/A'}`);
        
        // Check if price is recurring or one-time
        let priceType = 'one_time'; // default
        let checkoutMode = 'payment'; // default for one-time
        
        try {
            const price = await stripe.prices.retrieve(priceId);
            priceType = price.type; // 'one_time' or 'recurring'
            checkoutMode = priceType === 'recurring' ? 'subscription' : 'payment';
            console.log(`   Price Type: ${priceType} -> Using mode: ${checkoutMode}`);
        } catch (priceError) {
            console.warn(`   Could not retrieve price details, using default payment mode`);
        }
        
        // Create checkout session
        const session = await stripe.checkout.sessions.create({
            mode: checkoutMode,
            payment_method_types: ['card'],
            line_items: [
                {
                    price: priceId,
                    quantity: 1,
                },
            ],
            success_url: `${req.protocol}://${req.get('host')}/dashboard?payment=success&planId=${planId || '1'}&session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${req.protocol}://${req.get('host')}${req.body.cancelUrl && req.body.cancelUrl.startsWith('/') ? req.body.cancelUrl : (req.body.cancelUrl || '/pricing?payment=cancelled')}`,
            metadata: {
                planId: planId || '',
                jobId: jobId || '',
            },
        });
        
        console.log(`✅ [API] Checkout session created: ${session.id}`);
        
        res.json({ sessionId: session.id });
    } catch (error) {
        console.error(`\n❌ [API] Error creating checkout session:`);
        console.error(`   Error Type: ${error.type || 'Unknown'}`);
        console.error(`   Error Message: ${error.message}`);
        console.error(`   Error Code: ${error.code || 'N/A'}`);
        if (error.raw) {
            console.error(`   Stripe Raw Error:`, JSON.stringify(error.raw, null, 2));
        }
        console.error(`   Full Error:`, error);
        
        // Return more detailed error to frontend
        res.status(500).json({ 
            error: 'Failed to create checkout session', 
            details: error.message,
            type: error.type,
            code: error.code
        });
    }
});

/**
 * GET /api/config
 * Get public configuration (Stripe publishable key, etc.)
 */
router.get('/config', (req, res) => {
    const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY || '';
    // Use provided Supabase publishable key or from env
    const supabasePublishableKey = process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_D54x4iLcfvgchbpAPcT5ng_NsZK10SW';
    res.json({
        stripePublishableKey: publishableKey,
        supabasePublishableKey: supabasePublishableKey
    });
});

/**
 * POST /api/save-free-download
 * Save email and video link to Supabase for free generation downloads
 */
router.post('/save-free-download', async (req, res) => {
    try {
        if (!supabase) {
            return res.status(500).json({ 
                error: 'Supabase is not configured', 
                details: 'Supabase environment variables are not set.'
            });
        }
        
        const { email, videoUrl, jobId } = req.body;
        
        if (!email || !videoUrl) {
            return res.status(400).json({ error: 'Email and video URL are required' });
        }
        
        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({ error: 'Invalid email format' });
        }
        
        console.log(`\n💾 [API] Saving free download to Supabase`);
        console.log(`   Email: ${email}`);
        console.log(`   Job ID: ${jobId || 'N/A'}`);
        console.log(`   Video URL: ${videoUrl.substring(0, 50)}...`);
        
        // Save to Supabase - adjust table name and columns as needed
        const tableName = process.env.SUPABASE_TABLE_NAME || 'free_video_downloads';
        const { data, error } = await supabase
            .from(tableName)
            .insert([
                {
                    email: email,
                    video_link: videoUrl,
                    job_id: jobId || null,
                    created_at: new Date().toISOString()
                }
            ])
            .select();
        
        if (error) {
            console.error(`❌ [API] Supabase insert error:`, error);
            return res.status(500).json({ 
                error: 'Failed to save download info', 
                details: error.message 
            });
        }
        
        console.log(`✅ [API] Free download saved to Supabase`);
        res.json({ 
            success: true, 
            message: 'Download info saved successfully',
            data: data 
        });
    } catch (error) {
        console.error('❌ [API] Error saving free download:', error);
        res.status(500).json({ 
            error: 'Failed to save download info', 
            details: error.message 
        });
    }
});

/**
 * POST /api/verify-payment
 * Verify payment session and send confirmation email
 */
router.post('/verify-payment', async (req, res) => {
    try {
        if (!stripe) {
            return res.status(500).json({ 
                error: 'Stripe is not configured', 
                details: 'STRIPE_SECRET_KEY environment variable is not set. Please add it to your .env file.'
            });
        }
        
        const { sessionId } = req.body;
        
        if (!sessionId) {
            return res.status(400).json({ error: 'Session ID is required' });
        }

        console.log(`\n💳 [API] Verifying payment session: ${sessionId}`);

        // Retrieve the Stripe session to get customer email
        const session = await stripe.checkout.sessions.retrieve(sessionId);
        
        if (session.payment_status !== 'paid') {
            console.warn(`⚠️ Payment not completed for session ${sessionId}`);
            return res.status(400).json({ error: 'Payment not completed' });
        }

        const customerEmail = session.customer_details?.email || session.customer_email;
        const planId = session.metadata?.planId || '1';

        console.log(`   Customer Email: ${customerEmail || 'Not found'}`);
        console.log(`   Plan ID: ${planId}`);

        if (customerEmail) {
            // Send payment confirmation email
            await emailService.sendPaymentConfirmation(customerEmail, planId, sessionId);
            
            res.json({ 
                success: true, 
                email: customerEmail,
                planId: planId,
                message: 'Payment verified and confirmation email sent'
            });
        } else {
            console.warn(`⚠️ No customer email found in session ${sessionId}`);
            res.json({ 
                success: true, 
                planId: planId,
                message: 'Payment verified but no email found'
            });
        }
    } catch (error) {
        console.error('❌ Error verifying payment:', error);
        res.status(500).json({ 
            error: 'Failed to verify payment',
            details: error.message
        });
    }
});

/**
 * GET /api/user/videos
 * Get user's video history
 */
router.get('/user/videos', async (req, res) => {
    try {
        const userId = req.query.userId || req.headers['x-user-id'];
        if (!userId) {
            return res.status(400).json({ error: 'User ID required' });
        }

        const videos = await userStorage.getUserVideos(userId);
        res.json({ videos });
    } catch (error) {
        console.error('Error fetching user videos:', error);
        res.status(500).json({ error: 'Failed to fetch videos' });
    }
});

module.exports = router;

