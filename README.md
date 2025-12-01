# Momently Photos - AI-Powered Memory Video Generator

A web application that converts old family photos into animated videos using AI technology.

## Features

- Upload 1-10 photos
- Convert each photo to a 5-second animated video using RunwayML API
- Combine videos with smooth fade transitions
- Add custom soundtracks
- Download the final combined video

## Prerequisites

- Node.js (v14 or higher)
- FFmpeg installed on your system
- RunwayML API key

### Installing FFmpeg

**macOS:**
```bash
brew install ffmpeg
```

**Ubuntu/Debian:**
```bash
sudo apt-get update
sudo apt-get install ffmpeg
```

**Windows:**
Download from [FFmpeg website](https://ffmpeg.org/download.html) and add to PATH

## Installation

1. Clone the repository
2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file in the root directory:
```bash
cp .env.example .env
```

4. Edit `.env` and add your RunwayML API key:
```
RUNWAY_API_KEY=your_actual_api_key_here
PORT=3000
NODE_ENV=development
UPLOAD_DIR=./uploads
OUTPUT_DIR=./outputs
```

5. Create necessary directories:
```bash
mkdir -p uploads outputs temp media/soundtracks
```

## Running the Application

Start the server:
```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

The application will be available at `http://localhost:3000`

- Landing page: `http://localhost:3000`
- Dashboard: `http://localhost:3000/dashboard`

## API Endpoints

### POST /api/upload
Upload photos for video generation.

**Request:**
- Method: POST
- Content-Type: multipart/form-data
- Body: `photos` (array of image files, max 10)

**Response:**
```json
{
  "jobId": "uuid",
  "message": "Files uploaded successfully",
  "fileCount": 5
}
```

### POST /api/generate
Start video generation process.

**Request:**
```json
{
  "jobId": "uuid",
  "videoType": "combined" | "single",
  "soundtrack": 1-8
}
```

**Response:**
```json
{
  "jobId": "uuid",
  "status": "processing",
  "message": "Video generation started"
}
```

### GET /api/status/:jobId
Get the status of a video generation job.

**Response:**
```json
{
  "jobId": "uuid",
  "status": "uploaded" | "processing" | "completed" | "failed",
  "progress": 75,
  "outputPath": "/api/download/uuid",
  "error": null
}
```

### GET /api/download/:jobId
Download the generated video.

## Project Structure

```
momently/
├── server.js              # Main Express server
├── routes/
│   └── api.js            # API routes
├── services/
│   ├── runwayService.js  # RunwayML API integration
│   └── videoService.js   # FFmpeg video processing
├── uploads/              # Uploaded photos (gitignored)
├── outputs/              # Generated videos (gitignored)
├── temp/                 # Temporary files (gitignored)
└── media/                # Static assets
```

## How It Works

1. **Upload**: Users upload 1-10 photos through the dashboard
2. **Conversion**: Each photo is sent to RunwayML API to generate a 5-second animated video
3. **Combination**: Videos are combined with smooth fade transitions using FFmpeg
4. **Soundtrack**: Selected soundtrack is added to the final video
5. **Download**: User can download the completed video

## Notes

- Videos are processed asynchronously - the API returns immediately and status can be polled
- Generated videos are stored in the `outputs/` directory
- Uploaded photos are stored in the `uploads/` directory
- Temporary files are cleaned up after processing

## Troubleshooting

**FFmpeg not found:**
- Ensure FFmpeg is installed and available in your PATH
- Test with: `ffmpeg -version`

**RunwayML API errors:**
- Verify your API key is correct in `.env`
- Check RunwayML API documentation for current endpoint URLs
- Ensure you have sufficient API credits

**File upload errors:**
- Check file size limits (default: 10MB per file)
- Verify file types are supported (jpeg, jpg, png, heic)

## License

ISC
# momentlyphotos
