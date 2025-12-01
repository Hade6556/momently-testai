const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');
const sizeOf = require('image-size');

class RunwayService {
    constructor() {
        this.apiKey = process.env.RUNWAY_API_KEY?.trim();
        // RunwayML API endpoint - correct base URL
        this.apiUrl = process.env.RUNWAY_API_URL || 'https://api.dev.runwayml.com/v1';
        // RunwayML API version header (required)
        this.apiVersion = process.env.RUNWAY_API_VERSION || '2024-11-06';
        
        if (!this.apiKey) {
            console.warn('Warning: RUNWAY_API_KEY not set in environment variables');
        } else {
            console.log(`[RunwayService] API Key loaded: ${this.apiKey.substring(0, 10)}... (length: ${this.apiKey.length})`);
            console.log(`[RunwayService] API Version: ${this.apiVersion}`);
        }
    }

    /**
     * Convert a photo to a 5-second video using RunwayML API
     * @param {string|Object} imageInput - Path to the image file (string) OR file object with buffer, mimetype, originalname
     * @returns {Promise<string>} - URL of the generated video from RunwayML
     */
    async photoToVideo(imageInput) {
        if (!this.apiKey) {
            throw new Error('RunwayML API key not configured');
        }

        try {
            let imageBuffer;
            let contentType;
            let imageDataUrl;
            
            // Handle both file paths (legacy) and file objects with buffers (new)
            if (typeof imageInput === 'string') {
                // Legacy: file path
                imageBuffer = fs.readFileSync(imageInput);
                contentType = this.getContentType(imageInput);
                const imageBase64 = imageBuffer.toString('base64');
                imageDataUrl = `data:${contentType};base64,${imageBase64}`;
            } else {
                // New: file object with buffer, mimetype, originalname
                imageBuffer = imageInput.buffer;
                contentType = imageInput.mimetype || this.getContentType(imageInput.originalname);
                const imageBase64 = imageBuffer.toString('base64');
                imageDataUrl = `data:${contentType};base64,${imageBase64}`;
            }

            // Get image dimensions to calculate aspect ratio
            const dimensions = sizeOf.imageSize(imageBuffer);
            const imageWidth = dimensions.width;
            const imageHeight = dimensions.height;
            const imageAspectRatio = imageWidth / imageHeight;
            
            console.log(`[RunwayService] Image dimensions: ${imageWidth}x${imageHeight} (aspect ratio: ${imageAspectRatio.toFixed(2)})`);
            
            // RunwayML only accepts specific ratios - we need to map to the closest one
            // Allowed ratios: "1280:720", "720:1280", "1104:832", "832:1104", "960:960", "1584:672"
            const allowedRatios = [
                { ratio: "1280:720", aspect: 1280 / 720, name: "16:9 landscape" },
                { ratio: "720:1280", aspect: 720 / 1280, name: "9:16 portrait" },
                { ratio: "1104:832", aspect: 1104 / 832, name: "landscape" },
                { ratio: "832:1104", aspect: 832 / 1104, name: "portrait" },
                { ratio: "960:960", aspect: 960 / 960, name: "1:1 square" },
                { ratio: "1584:672", aspect: 1584 / 672, name: "ultra-wide landscape" }
            ];
            
            // Find the closest matching ratio by aspect ratio difference
            let closestRatio = allowedRatios[0];
            let minDifference = Math.abs(imageAspectRatio - allowedRatios[0].aspect);
            
            for (const allowedRatio of allowedRatios) {
                const difference = Math.abs(imageAspectRatio - allowedRatio.aspect);
                if (difference < minDifference) {
                    minDifference = difference;
                    closestRatio = allowedRatio;
                }
            }
            
            const videoRatio = closestRatio.ratio;
            console.log(`[RunwayService] Selected video ratio: ${videoRatio} (${closestRatio.name}, aspect ratio: ${closestRatio.aspect.toFixed(2)})`);

            // RunwayML API requires correct format with prompt and image
            const promptText = `Create a 5-second realistic video moment from this photo. Animate every person with natural, context-appropriate movement based on their pose and relationship to each other. If the photo shows a couple, add subtle affection such as soft smiles or leaning slightly closer. If friends or two women, add small shared reactions like a brief laugh, a glance, or a warm expression. If children, animate playful micro-expressions, curious eye movement, or light mimic gestures. If someone is holding an object, make the object shift slightly as if reacting to weight. Animate full-body micro-motions: breathing, posture shifts, blinking, gentle head and hand movements. Add light, realistic clothing and hair motion and minimal natural camera drift, but keep the composition stable. Preserve all original identities and background exactly as in the image while enhancing the moment with life-like emotional energy.`;

            // RunwayML API request body format (matching official API docs)
            const requestBody = {
                promptText: promptText,
                promptImage: imageDataUrl, // Single string, not array
                seed: Math.floor(Math.random() * 4294967295), // Max seed value
                ratio: videoRatio, // Dynamic ratio based on image aspect ratio
                duration: 5,
                contentModeration: {
                    publicFigureThreshold: "auto"
                },
                model: "gen4_turbo"
            };

            // Correct endpoint: /image_to_video (not /videos)
            const endpoint = `${this.apiUrl}/image_to_video`;
            
            console.log(`\n🚀 [RunwayService] Sending request to RunwayML API`);
            console.log(`📍 Endpoint: ${endpoint}`);
            console.log(`📦 Request body keys:`, Object.keys(requestBody));
            console.log(`⚙️  Model: ${requestBody.model}, Duration: ${requestBody.duration}, Ratio: ${requestBody.ratio}`);
            console.log(`🔑 API Key: ${this.apiKey.substring(0, 10)}... (length: ${this.apiKey.length})`);
            console.log(`📋 API Version Header: ${this.apiVersion}`);
            console.log(`🖼️  Image size: ${(imageBuffer.length / 1024).toFixed(2)} KB`);
            
            const response = await axios.post(
                endpoint,
                requestBody,
                {
                    headers: {
                        'Authorization': `Bearer ${this.apiKey}`,
                        'Content-Type': 'application/json',
                        'X-Runway-Version': this.apiVersion
                    },
                    timeout: 300000 // 5 minutes timeout
                }
            );
            
            console.log(`[RunwayService] ✅ Successfully connected to RunwayML API`);
            console.log(`[RunwayService] Response:`, JSON.stringify(response.data, null, 2));

            // Extract task/video ID from response
            // RunwayML returns video ID in various formats
            const taskId = response.data.id || 
                          response.data.video_id || 
                          response.data.videoId ||
                          response.data.task_id || 
                          response.data.taskId ||
                          response.data.task?.id ||
                          response.data.video?.id;
            
            if (!taskId) {
                console.error('[RunwayService] API Response:', JSON.stringify(response.data, null, 2));
                throw new Error('Task/Video ID not found in API response');
            }
            
            console.log(`[RunwayService] Task/Video created: ${taskId}`);
            const videoUrl = await this.pollForCompletion(taskId);

            // Return the RunwayML video URL directly (no local download)
            return videoUrl;
        } catch (error) {
            console.error('\n❌ [RunwayService] ERROR in photo-to-video conversion:');
            console.error('Error message:', error.message);
            console.error('Error stack:', error.stack);
            
            if (error.response) {
                console.error('\n📡 [RunwayService] API Response Details:');
                console.error('Status Code:', error.response.status);
                console.error('Status Text:', error.response.statusText);
                console.error('Response Data:', JSON.stringify(error.response.data, null, 2));
                console.error('\n📤 [RunwayService] Request Details:');
                console.error('Request URL:', error.config?.url);
                console.error('Request Method:', error.config?.method);
                console.error('Request Headers:', JSON.stringify({
                    ...error.config?.headers,
                    'Authorization': error.config?.headers?.Authorization ? `${error.config.headers.Authorization.substring(0, 20)}...` : 'N/A'
                }, null, 2));
                
                if (error.response.status === 401) {
                    const errorDetails = error.response.data?.error || error.response.data?.message || JSON.stringify(error.response.data);
                    console.error('\n🔑 [RunwayService] 401 UNAUTHORIZED - Authentication Failed');
                    console.error('API Key starts with:', this.apiKey?.substring(0, 10) + '...');
                    console.error('API Key length:', this.apiKey?.length);
                    throw new Error(`RunwayML authentication failed (401). ${errorDetails}. Please verify your API key is correct.`);
                }
            } else {
                console.error('\n🌐 [RunwayService] Network/Request Error:');
                console.error('Error:', error.message);
                if (error.code) {
                    console.error('Error Code:', error.code);
                }
            }
            throw new Error(`RunwayML conversion failed: ${error.message}`);
        }
    }

    /**
     * Poll RunwayML API for task completion
     * @param {string} taskId - Task ID from RunwayML
     * @returns {Promise<string>} - URL of the completed video
     */
    async pollForCompletion(taskId, maxAttempts = 120, interval = 2000) {
        console.log(`[RunwayService] Polling for task completion: ${taskId}`);
        
        // Correct polling endpoint
        const endpoint = `${this.apiUrl}/tasks/${taskId}`;
        
        for (let i = 0; i < maxAttempts; i++) {
            try {
                const response = await axios.get(
                    endpoint,
                    {
                        headers: {
                            'Authorization': `Bearer ${this.apiKey}`,
                            'X-Runway-Version': this.apiVersion
                        }
                    }
                );
                
                const status = response.data.status;
                console.log(`[RunwayService] Task ${taskId} status: ${status} (attempt ${i + 1}/${maxAttempts})`);
                
                if (status === 'SUCCEEDED') {
                    console.log(`[RunwayService] ✅ Task completed successfully!`);
                    console.log(`[RunwayService] Response data:`, JSON.stringify(response.data, null, 2));
                    
                    // Extract video URL - it's directly in output[0] as a string
                    const videoUrl = response.data.output?.[0];
                    
                    // If output[0] is an object, try .video property
                    const finalVideoUrl = typeof videoUrl === 'string' ? videoUrl : videoUrl?.video;
                    
                    if (!finalVideoUrl) {
                        console.error('[RunwayService] Response data:', JSON.stringify(response.data, null, 2));
                        throw new Error('Video URL not found in response. Expected response.data.output[0] or response.data.output[0].video');
                    }
                    
                    console.log(`[RunwayService] Video URL: ${finalVideoUrl}`);
                    return finalVideoUrl;
                } else if (status === 'FAILED' || status === 'CANCELLED') {
                    const errorMsg = response.data.error || response.data.message || 'RunwayML task failed';
                    console.error(`[RunwayService] ❌ Task ${status}:`, errorMsg);
                    throw new Error(`RunwayML generation ${status.toLowerCase()}: ${errorMsg}`);
                } else if (status === 'RUNNING' || status === 'PENDING') {
                    // Continue polling
                    console.log(`[RunwayService] Task is ${status}, continuing to poll...`);
                } else {
                    console.warn(`[RunwayService] ⚠️  Unknown status: ${status}`);
                    // Continue polling for unknown statuses (might be a new status)
                }

                // Wait before next poll (2 seconds as per example)
                if (i < maxAttempts - 1) {
                    await new Promise(resolve => setTimeout(resolve, interval));
                }
            } catch (error) {
                if (error.response) {
                    if (error.response.status === 404) {
                        throw new Error('Task not found');
                    } else if (error.response.status === 401) {
                        throw new Error('Invalid API key');
                    }
                    console.error('[RunwayService] API Error:', error.response.data);
                }
                
                // If it's not the last attempt, continue polling
                if (i < maxAttempts - 1) {
                    await new Promise(resolve => setTimeout(resolve, interval));
                    continue;
                }
                
                throw error;
            }
        }

        throw new Error('Task timeout: video generation took too long');
    }

    /**
     * Get content type based on file extension
     * @param {string} filePath - Path to the file
     * @returns {string} - MIME type
     */
    getContentType(filePath) {
        const ext = path.extname(filePath).toLowerCase();
        const types = {
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
            '.heic': 'image/heic'
        };
        return types[ext] || 'image/jpeg';
    }

}

module.exports = new RunwayService();

