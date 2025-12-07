const fs = require('fs').promises;
const path = require('path');
const { v4: uuidv4 } = require('uuid');

class UserStorage {
    constructor() {
        this.storageDir = path.join(__dirname, '../data/users');
        this.init();
    }

    async init() {
        try {
            await fs.mkdir(this.storageDir, { recursive: true });
        } catch (error) {
            console.error('Error initializing user storage:', error);
        }
    }

    // Generate or get user ID from payment session
    async getOrCreateUserId(sessionId, email) {
        const userIdFile = path.join(this.storageDir, 'user_map.json');
        
        try {
            let userMap = {};
            if (await fs.access(userIdFile).then(() => true).catch(() => false)) {
                const data = await fs.readFile(userIdFile, 'utf8');
                userMap = JSON.parse(data);
            }
            
            // Check if session already has a user ID
            if (userMap[sessionId]) {
                return userMap[sessionId];
            }
            
            // Create new user ID
            const userId = uuidv4();
            userMap[sessionId] = userId;
            
            // Also map by email if provided
            if (email) {
                userMap[`email:${email}`] = userId;
            }
            
            await fs.writeFile(userIdFile, JSON.stringify(userMap, null, 2));
            return userId;
        } catch (error) {
            console.error('Error getting user ID:', error);
            // Fallback: use session ID as user ID
            return sessionId || uuidv4();
        }
    }

    // Save video to user's history
    async saveVideo(userId, videoData) {
        const userFile = path.join(this.storageDir, `${userId}.json`);
        
        try {
            let userData = { userId, videos: [] };
            
            if (await fs.access(userFile).then(() => true).catch(() => false)) {
                const data = await fs.readFile(userFile, 'utf8');
                userData = JSON.parse(data);
            }
            
            const video = {
                videoId: uuidv4(),
                jobId: videoData.jobId,
                videoUrl: videoData.videoUrl,
                thumbnail: videoData.thumbnail || null,
                createdAt: new Date().toISOString(),
                status: 'completed'
            };
            
            userData.videos.unshift(video); // Add to beginning
            userData.lastUpdated = new Date().toISOString();
            
            await fs.writeFile(userFile, JSON.stringify(userData, null, 2));
            return video;
        } catch (error) {
            console.error('Error saving video:', error);
            throw error;
        }
    }

    // Get user's video history
    async getUserVideos(userId) {
        const userFile = path.join(this.storageDir, `${userId}.json`);
        
        try {
            if (await fs.access(userFile).then(() => true).catch(() => false)) {
                const data = await fs.readFile(userFile, 'utf8');
                const userData = JSON.parse(data);
                return userData.videos || [];
            }
            return [];
        } catch (error) {
            console.error('Error getting user videos:', error);
            return [];
        }
    }
}

module.exports = new UserStorage();

