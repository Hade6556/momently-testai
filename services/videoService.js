const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const fs = require('fs').promises;
const os = require('os');

class VideoService {
    /**
     * Add watermark to video (for free generations)
     * @param {Buffer|string} videoInput - Video buffer or base64 string
     * @param {string} watermarkText - Text to display as watermark
     * @returns {Promise<string>} - Base64 encoded watermarked video
     */
    async addWatermark(videoInput, watermarkText = 'momently.photos') {
        const tempDir = os.tmpdir();
        const inputPath = path.join(tempDir, `input-${Date.now()}.mp4`);
        const outputPath = path.join(tempDir, `watermarked-${Date.now()}.mp4`);
        
        try {
            // Write input video to temp file
            let videoBuffer;
            if (typeof videoInput === 'string') {
                // It's base64
                videoBuffer = Buffer.from(videoInput, 'base64');
            } else {
                videoBuffer = videoInput;
            }
            await fs.writeFile(inputPath, videoBuffer);
            
            // Add watermark using FFmpeg
            await new Promise((resolve, reject) => {
                ffmpeg(inputPath)
                    .videoFilters([
                        // Semi-transparent white text in bottom-right corner
                        {
                            filter: 'drawtext',
                            options: {
                                text: watermarkText,
                                fontsize: 24,
                                fontcolor: 'white@0.7',
                                x: '(w-text_w-20)',
                                y: '(h-text_h-20)',
                                shadowcolor: 'black@0.5',
                                shadowx: 2,
                                shadowy: 2
                            }
                        }
                    ])
                    .outputOptions([
                        '-c:v libx264',
                        '-preset fast',
                        '-crf 23',
                        '-c:a copy'
                    ])
                    .output(outputPath)
                    .on('end', resolve)
                    .on('error', reject)
                    .run();
            });
            
            // Read output and convert to base64
            const watermarkedBuffer = await fs.readFile(outputPath);
            const watermarkedBase64 = watermarkedBuffer.toString('base64');
            
            // Clean up temp files
            await fs.unlink(inputPath).catch(() => {});
            await fs.unlink(outputPath).catch(() => {});
            
            return watermarkedBase64;
        } catch (error) {
            // Clean up temp files on error
            await fs.unlink(inputPath).catch(() => {});
            await fs.unlink(outputPath).catch(() => {});
            throw error;
        }
    }
    /**
     * Combine multiple videos with fade transitions
     * @param {string[]} videoPaths - Array of video file paths
     * @param {string} outputPath - Output video path
     * @param {number} fadeDuration - Fade duration in seconds (default: 0.5)
     * @returns {Promise<string>} - Path to the combined video
     */
    async combineVideosWithFades(videoPaths, outputPath, fadeDuration = 0.5) {
        if (videoPaths.length === 0) {
            throw new Error('No videos to combine');
        }

        if (videoPaths.length === 1) {
            // Just copy the single video
            await fs.copyFile(videoPaths[0], outputPath);
            return outputPath;
        }

        return new Promise((resolve, reject) => {
            let command = ffmpeg();

            // Add all videos
            videoPaths.forEach((videoPath, index) => {
                command = command.input(videoPath);
            });

            // Create filter complex for fade transitions
            const filterComplex = this.createFadeFilter(videoPaths.length, fadeDuration);

            command
                .complexFilter(filterComplex)
                .outputOptions([
                    '-c:v libx264',
                    '-preset medium',
                    '-crf 23',
                    '-pix_fmt yuv420p'
                ])
                .output(outputPath)
                .on('start', (commandLine) => {
                    console.log('FFmpeg command:', commandLine);
                })
                .on('progress', (progress) => {
                    console.log('Processing: ' + progress.percent + '% done');
                })
                .on('end', () => {
                    console.log('Video combination completed');
                    resolve(outputPath);
                })
                .on('error', (err) => {
                    console.error('FFmpeg error:', err);
                    reject(err);
                })
                .run();
        });
    }

    /**
     * Create FFmpeg filter complex for fade transitions
     * @param {number} videoCount - Number of videos
     * @param {number} fadeDuration - Fade duration in seconds
     * @returns {string} - Filter complex string
     */
    createFadeFilter(videoCount, fadeDuration) {
        const filters = [];
        const videoDuration = 5; // Each video is 5 seconds

        // Scale all videos to same resolution (1080p) and prepare for xfade
        for (let i = 0; i < videoCount; i++) {
            filters.push(`[${i}:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1[v${i}]`);
        }

        // Create fade transitions using xfade
        // xfade requires: [v0][v1]xfade=transition=fade:duration=0.5:offset=4.5[vfade1]
        // Then: [vfade1][v2]xfade=transition=fade:duration=0.5:offset=9.5[vfade2]
        // And so on...
        
        let currentOutput = 'v0';
        let currentOffset = videoDuration - fadeDuration; // First transition at 4.5s
        
        for (let i = 1; i < videoCount; i++) {
            const nextInput = `v${i}`;
            const outputName = i === videoCount - 1 ? 'final' : `vfade${i}`;
            
            filters.push(
                `[${currentOutput}][${nextInput}]xfade=transition=fade:duration=${fadeDuration}:offset=${currentOffset}[${outputName}]`
            );
            
            currentOutput = outputName;
            currentOffset += videoDuration - fadeDuration; // Next transition offset
        }

        return filters.join(';');
    }

    /**
     * Add soundtrack to video
     * @param {string} videoPath - Path to the video file
     * @param {string} audioPath - Path to the audio file
     * @param {string} outputPath - Output video path
     * @returns {Promise<string>} - Path to the final video
     */
    async addSoundtrack(videoPath, audioPath, outputPath) {
        return new Promise((resolve, reject) => {
            ffmpeg(videoPath)
                .input(audioPath)
                .outputOptions([
                    '-c:v copy', // Copy video stream (no re-encoding)
                    '-c:a aac', // Encode audio as AAC
                    '-shortest', // Finish encoding when the shortest input stream ends
                    '-map 0:v:0', // Map video from first input
                    '-map 1:a:0' // Map audio from second input
                ])
                .output(outputPath)
                .on('start', (commandLine) => {
                    console.log('FFmpeg command:', commandLine);
                })
                .on('progress', (progress) => {
                    console.log('Processing: ' + progress.percent + '% done');
                })
                .on('end', () => {
                    console.log('Soundtrack added successfully');
                    resolve(outputPath);
                })
                .on('error', (err) => {
                    console.error('FFmpeg error:', err);
                    reject(err);
                })
                .run();
        });
    }

    /**
     * Get video duration
     * @param {string} videoPath - Path to video file
     * @returns {Promise<number>} - Duration in seconds
     */
    async getVideoDuration(videoPath) {
        return new Promise((resolve, reject) => {
            ffmpeg.ffprobe(videoPath, (err, metadata) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(metadata.format.duration);
                }
            });
        });
    }
}

module.exports = new VideoService();

