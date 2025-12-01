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
   - Copy `.env.example` to `.env` (if it exists) or create `.env`
   - Add your API keys:
     ```
     RUNWAY_API_KEY=your_api_key_here
     STRIPE_SECRET_KEY=sk_live_your_secret_key_here
     ```
   
   **Important for Stripe:** 
   - Get your Stripe Secret Key from: https://dashboard.stripe.com/apikeys
   - Use your **Secret key** (starts with `sk_live_`) for the backend
   - The publishable key is already in `stripe-checkout.js` (starts with `pk_live_`)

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

