const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const { v4: uuidv4 } = require('uuid');
const axios = require('axios');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const runwayService = require('../services/runwayService');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
        const uploadDir = path.join(__dirname, '../uploads');
        const outputDir = path.join(__dirname, '../outputs');
        
        // Create directories if they don't exist
        try {
            await fs.mkdir(uploadDir, { recursive: true });
            await fs.mkdir(outputDir, { recursive: true });
        } catch (error) {
            console.error('Error creating directories:', error);
        }
        
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueName = `${uuidv4()}-${file.originalname}`;
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 10 * 1024 * 1024 // 10MB limit
    },
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|heic/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);

        if (extname && mimetype) {
            return cb(null, true);
        } else {
            cb(new Error('Only image files are allowed (jpeg, jpg, png, heic)'));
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
        const filePaths = req.files.map(file => file.path);

        // Store job information
        activeJobs.set(jobId, {
            id: jobId,
            status: 'uploaded',
            files: filePaths,
            createdAt: new Date()
        });

        console.log(`\n✅ [API] Files uploaded successfully`);
        console.log(`   Job ID: ${jobId}`);
        console.log(`   File count: ${req.files.length}`);
        console.log(`   File paths:`, filePaths);
        console.log(`   Total active jobs: ${activeJobs.size}`);

        res.json({
            jobId: jobId,
            message: 'Files uploaded successfully',
            fileCount: req.files.length,
            fileNames: req.files.map(file => file.filename)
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
    const { jobId, videoType, soundtrack } = req.body;

    console.log(`\n🎬 [API] Video generation request received`);
    console.log(`   Job ID: ${jobId}`);
    console.log(`   Video Type: ${videoType || 'combined'}`);
    console.log(`   Soundtrack: ${soundtrack || 'none'}`);

    if (!jobId) {
        return res.status(400).json({ error: 'Job ID is required' });
    }

    const job = activeJobs.get(jobId);
    if (!job) {
        console.error(`❌ [API] Job not found: ${jobId}`);
        return res.status(404).json({ error: 'Job not found' });
    }

    // Update job status
    job.status = 'processing';
    job.videoType = videoType || 'combined';
    job.soundtrack = soundtrack;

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
        message: 'Video generation started'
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
        videoUrl: job.videoUrl || null, // RunwayML video URL for preview and download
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
    
    // Return image URLs (relative paths that will be served by /uploads)
    const imageUrls = job.files.map(filePath => {
        // filePath is already the full path, extract just the filename
        const filename = path.basename(filePath);
        return `/uploads/${filename}`;
    });
    
    console.log(`✅ [API] Returning ${imageUrls.length} image URLs for job ${jobId}:`, imageUrls);
    res.json({ images: imageUrls });
});

router.get('/download/:jobId', async (req, res) => {
    const { jobId } = req.params;
    const job = activeJobs.get(jobId);

    if (!job) {
        return res.status(404).json({ error: 'Job not found' });
    }

    if (job.status !== 'completed' || !job.videoUrl) {
        return res.status(400).json({ error: 'Video not ready yet' });
    }

    try {
        console.log(`📥 [API] Download request for job ${jobId}`);
        console.log(`   Video URL: ${job.videoUrl}`);
        
        // Fetch the video from RunwayML
        const videoResponse = await axios.get(job.videoUrl, {
            responseType: 'stream',
            timeout: 300000 // 5 minutes timeout
        });
        
        // Set download headers
        res.setHeader('Content-Disposition', `attachment; filename="momently-video-${jobId}.mp4"`);
        res.setHeader('Content-Type', 'video/mp4');
        
        // Stream the video to the client
        videoResponse.data.pipe(res);
        
        console.log(`✅ [API] Video download started for job ${jobId}`);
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
        job.progress = 10;
        console.log(`Starting video generation for job ${jobId}`);

        // Convert each photo to video using RunwayML
        const totalFiles = job.files.length;
        job.videoUrls = [];
        
        for (let i = 0; i < totalFiles; i++) {
            const imagePath = job.files[i];

            console.log(`Converting photo ${i + 1}/${totalFiles} to video...`);
            job.progress = 10 + (i / totalFiles) * 80;

            try {
                // photoToVideo returns the RunwayML video URL directly
                const videoUrl = await runwayService.photoToVideo(imagePath);
                
                // Store RunwayML video URL
                if (videoUrl) {
                    job.videoUrls.push(videoUrl);
                }
            } catch (error) {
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

        job.progress = 100;
        job.status = 'completed';
        
        // Use the first video URL for preview and download
        if (job.videoUrls && job.videoUrls.length > 0) {
            job.videoUrl = job.videoUrls[0];
        }

        console.log(`Video generation completed for job ${jobId}`);
        console.log(`Video URL: ${job.videoUrl}`);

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
        const { priceId, planId, jobId } = req.body;
        
        if (!priceId) {
            return res.status(400).json({ error: 'Price ID is required' });
        }
        
        console.log(`\n💳 [API] Creating Stripe Checkout Session`);
        console.log(`   Price ID: ${priceId}`);
        console.log(`   Plan ID: ${planId || 'N/A'}`);
        console.log(`   Job ID: ${jobId || 'N/A'}`);
        
        // Create checkout session
        const session = await stripe.checkout.sessions.create({
            mode: 'payment',
            payment_method_types: ['card'],
            line_items: [
                {
                    price: priceId,
                    quantity: 1,
                },
            ],
            success_url: `${req.protocol}://${req.get('host')}/dashboard.html?payment=success&session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${req.protocol}://${req.get('host')}${req.body.cancelUrl || '/dashboard.html?payment=cancelled'}`,
            metadata: {
                planId: planId || '',
                jobId: jobId || '',
            },
        });
        
        console.log(`✅ [API] Checkout session created: ${session.id}`);
        
        res.json({ sessionId: session.id });
    } catch (error) {
        console.error(`❌ [API] Error creating checkout session:`, error);
        res.status(500).json({ error: 'Failed to create checkout session', details: error.message });
    }
});

module.exports = router;

