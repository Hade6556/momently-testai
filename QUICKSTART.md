# Quick Start Guide

## ✅ Setup Complete!

Your system is now configured with:
- ✅ RunwayML API key configured in `.env`
- ✅ Soundtracks added (6 tracks: calm, jazz, lofi, nostalgia, sentimental, sorrow)
- ✅ Backend API ready
- ✅ Dashboard ready

## 🚀 Start the Server

```bash
npm install  # If you haven't already
npm start
```

The server will run on `http://localhost:3000`

## 📝 How to Use

1. **Open Dashboard**: Navigate to `http://localhost:3000/dashboard`

2. **Upload Photos**: 
   - Click on any image placeholder (1-10)
   - Select a photo from your computer
   - Repeat for up to 10 photos

3. **Configure Options**:
   - Choose "Combined video" or "Single clips"
   - Select a soundtrack (6 options available)

4. **Generate Video**:
   - Click "Generate my video"
   - Wait for processing (status updates every 3 seconds)
   - Download when complete

## 🎵 Soundtrack Mapping

The 6 soundtracks are mapped as follows:
- Button 1 → calm.mp3
- Button 2 → jazz.mp3
- Button 3 → lofi.mp3
- Button 4 → nostalgia.mp3
- Button 5 → sentimental.mp3
- Button 6 → sorrow.mp3

## ⚠️ Important Notes

### RunwayML API
The RunwayML API integration will try multiple endpoints automatically:
- `/gen2/image-to-video`
- `/v1/image-to-video`
- `/image-to-video`

If you encounter API errors, check:
1. Your API key is correct
2. You have sufficient API credits
3. The API endpoint format matches RunwayML's current documentation

### FFmpeg Required
Make sure FFmpeg is installed:
```bash
# Check if installed
ffmpeg -version

# Install if needed:
# macOS: brew install ffmpeg
# Ubuntu: sudo apt-get install ffmpeg
```

### Processing Time
- Each photo → 5s video: ~30-60 seconds (depends on RunwayML)
- Combining videos: ~10-30 seconds
- Adding soundtrack: ~5-10 seconds
- **Total for 10 photos: ~10-15 minutes**

## 🐛 Troubleshooting

**"RunwayML API key not configured"**
- Check `.env` file exists and has `RUNWAY_API_KEY`

**"FFmpeg not found"**
- Install FFmpeg (see above)

**"Soundtrack file not found"**
- Ensure soundtracks are in `media/soundtracks/` directory
- Files should be: calm.mp3, jazz.mp3, lofi.mp3, nostalgia.mp3, sentimental.mp3, sorrow.mp3

**API Errors**
- Check RunwayML API documentation for current endpoints
- Verify API key is valid
- Check network connectivity

## 📁 File Structure

```
momently/
├── uploads/          # Uploaded photos (auto-created)
├── outputs/          # Generated videos (auto-created)
├── temp/             # Temporary processing files (auto-created)
├── media/
│   └── soundtracks/  # Your 6 soundtrack files
└── .env             # Your API key (already configured)
```

## 🎬 Next Steps

1. Test with 1-2 photos first
2. Monitor console logs for any API issues
3. Adjust RunwayML API endpoints if needed based on their documentation
4. Enjoy creating videos! 🎉

