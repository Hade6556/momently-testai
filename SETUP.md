# Setup Instructions

## Initial Setup

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Install FFmpeg**
   - macOS: `brew install ffmpeg`
   - Ubuntu: `sudo apt-get install ffmpeg`
   - Windows: Download from https://ffmpeg.org/download.html

3. **Configure Environment**
   - Create a `.env` file in the root directory
   - Add your API keys:
     ```
     # Stripe Payment Configuration
     # Get your keys from: https://dashboard.stripe.com/apikeys
     STRIPE_SECRET_KEY=sk_test_your_secret_key_here
     STRIPE_PUBLISHABLE_KEY=pk_test_your_publishable_key_here
     
     # RunPod API Configuration (for video generation)
     RUNPOD_API_KEY=your_runpod_api_key_here
     RUNPOD_SERVERLESS_API_ID=your_serverless_api_id_here
     RUNPOD_WORKFLOW_NAME=image_to_video
     
     # Email Configuration (optional, for payment confirmations)
     EMAIL_HOST=smtp.gmail.com
     EMAIL_PORT=587
     EMAIL_USER=your_email@gmail.com
     EMAIL_PASS=your_app_password_here
     
     # Supabase Configuration (for free generation downloads)
     SUPABASE_URL=https://your-project.supabase.co
     SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
     SUPABASE_PUBLISHABLE_KEY=your_publishable_key_here
     SUPABASE_TABLE_NAME=free_video_downloads
     
     # Server Configuration
     PORT=3000
     NODE_ENV=development
     ```
   
   **Important for Stripe:** 
   - Get both keys from: https://dashboard.stripe.com/apikeys
   - Use **Secret key** (starts with `sk_test_` or `sk_live_`) for `STRIPE_SECRET_KEY`
   - Use **Publishable key** (starts with `pk_test_` or `pk_live_`) for `STRIPE_PUBLISHABLE_KEY`
   - Use test keys for development, live keys for production
   
   **Important for Supabase (Free Generation Downloads):**
   - Get your Supabase URL and keys from: https://app.supabase.com/project/_/settings/api
   - Use **Service Role Key** (secret, starts with `eyJ...`) for `SUPABASE_SERVICE_ROLE_KEY`
   - Use **anon/public key** (starts with `eyJ...`) for `SUPABASE_PUBLISHABLE_KEY`
   - Table name defaults to `free_video_downloads` (create table with columns: `email`, `video_link`, `job_id`, `created_at`)
   - Or specify custom table name with `SUPABASE_TABLE_NAME` environment variable

4. **Create Directories**
   ```bash
   mkdir -p uploads outputs temp media/soundtracks
   ```

5. **Add Soundtrack Files**
   Place your soundtrack MP3 files in `media/soundtracks/` directory:
   - `1.mp3`
   - `2.mp3`
   - `3.mp3`
   - `4.mp3`
   - `5.mp3`
   - `6.mp3`
   - `7.mp3`
   - `8.mp3`

## RunwayML API Configuration

**Important:** The RunwayML API integration in this code is a template. You'll need to:

1. Sign up for RunwayML API access at https://runwayml.com
2. Get your API key from the dashboard
3. Check RunwayML's current API documentation for:
   - Correct endpoint URLs
   - Request/response formats
   - Authentication method
   - Available parameters

The current implementation in `services/runwayService.js` uses:
- Endpoint: `https://api.runwayml.com/v1/image-to-video`
- Bearer token authentication
- FormData with image file
- Polling for task completion

You may need to adjust these based on RunwayML's actual API.

## Testing

1. Start the server:
   ```bash
   npm start
   ```

2. Open the dashboard:
   ```
   http://localhost:3000/dashboard
   ```

3. Upload photos and test the generation process

## Troubleshooting

### FFmpeg Issues
- Verify installation: `ffmpeg -version`
- Check PATH includes FFmpeg binary
- On Windows, ensure FFmpeg.exe is accessible

### RunwayML API Issues
- Verify API key is correct
- Check API rate limits and credits
- Review RunwayML API documentation for current endpoints
- Check network connectivity

### File Upload Issues
- Ensure `uploads/` directory exists and is writable
- Check file size limits (default: 10MB)
- Verify file types are supported

