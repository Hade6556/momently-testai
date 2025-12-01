#!/usr/bin/env node

/**
 * Setup script to create .env file with RunwayML API key
 * Usage: node setup-env.js
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

const envPath = path.join(__dirname, '.env');
const envExamplePath = path.join(__dirname, '.env.example');

// Check if .env already exists
if (fs.existsSync(envPath)) {
    rl.question('.env file already exists. Overwrite? (y/N): ', (answer) => {
        if (answer.toLowerCase() !== 'y') {
            console.log('Setup cancelled.');
            rl.close();
            return;
        }
        createEnvFile();
    });
} else {
    createEnvFile();
}

function createEnvFile() {
    // Read .env.example if it exists
    let envContent = '';
    if (fs.existsSync(envExamplePath)) {
        envContent = fs.readFileSync(envExamplePath, 'utf8');
    } else {
        envContent = `# RunwayML API Configuration
RUNWAY_API_KEY=
RUNWAY_API_URL=https://api.runwayml.com/v1

# Server Configuration
PORT=3000
NODE_ENV=development

# File Storage
UPLOAD_DIR=./uploads
OUTPUT_DIR=./outputs
`;
    }

    rl.question('Enter your RunwayML API key: ', (apiKey) => {
        if (!apiKey || apiKey.trim() === '') {
            console.log('API key is required. Setup cancelled.');
            rl.close();
            return;
        }

        // Replace or add API key
        if (envContent.includes('RUNWAY_API_KEY=')) {
            envContent = envContent.replace(/RUNWAY_API_KEY=.*/, `RUNWAY_API_KEY=${apiKey.trim()}`);
        } else {
            envContent = `RUNWAY_API_KEY=${apiKey.trim()}\n${envContent}`;
        }

        // Write .env file
        fs.writeFileSync(envPath, envContent);
        console.log('\n✅ .env file created successfully!');
        console.log('📝 API key has been saved.');
        console.log('\nNext steps:');
        console.log('1. Make sure FFmpeg is installed');
        console.log('2. Add soundtrack files to media/soundtracks/ (1.mp3 through 8.mp3)');
        console.log('3. Run: npm start');
        rl.close();
    });
}

