const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const fs = require('fs').promises;

class VideoService {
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

