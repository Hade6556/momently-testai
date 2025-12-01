/**
 * Test script to verify RunwayML API connection
 * Run with: node test-runway-api.js
 */

require('dotenv').config();
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');

const apiKey = process.env.RUNWAY_API_KEY;
const apiUrl = process.env.RUNWAY_API_URL || 'https://api.runwayml.com/v1';

console.log('Testing RunwayML API Connection...');
console.log('API Key:', apiKey ? `${apiKey.substring(0, 10)}...` : 'NOT SET');
console.log('API URL:', apiUrl);
console.log('');

if (!apiKey) {
    console.error('ERROR: RUNWAY_API_KEY not set in .env file');
    process.exit(1);
}

// Test different endpoints and auth methods
const endpoints = [
    `${apiUrl}/gen2/image-to-video`,
    `${apiUrl}/v1/image-to-video`,
    `${apiUrl}/image-to-video`,
    'https://api.runwayml.com/v1/gen2/image-to-video'
];

const authMethods = [
    { name: 'Bearer Token', header: { 'Authorization': `Bearer ${apiKey}` } },
    { name: 'X-Runway-API-Key', header: { 'X-Runway-API-Key': apiKey } },
    { name: 'X-API-Key', header: { 'X-API-Key': apiKey } },
    { name: 'Authorization (no Bearer)', header: { 'Authorization': apiKey } },
    { name: 'x-runway-api-key (lowercase)', header: { 'x-runway-api-key': apiKey } }
];

// Create a simple test image (1x1 pixel PNG)
const testImage = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

async function testEndpoint(endpoint, authMethod) {
    try {
        const formData = new FormData();
        formData.append('image', testImage, {
            filename: 'test.png',
            contentType: 'image/png'
        });
        formData.append('duration', '5');

        const response = await axios.post(
            endpoint,
            formData,
            {
                headers: {
                    ...authMethod.header,
                    ...formData.getHeaders()
                },
                timeout: 10000,
                validateStatus: () => true // Don't throw on any status
            }
        );

        return {
            success: response.status < 400,
            status: response.status,
            data: response.data,
            authMethod: authMethod.name
        };
    } catch (error) {
        return {
            success: false,
            status: error.response?.status || 'ERROR',
            error: error.message,
            data: error.response?.data,
            authMethod: authMethod.name
        };
    }
}

async function runTests() {
    console.log('Testing endpoints and authentication methods...\n');
    
    for (const endpoint of endpoints) {
        console.log(`Testing endpoint: ${endpoint}`);
        for (const authMethod of authMethods) {
            const result = await testEndpoint(endpoint, authMethod);
            
            if (result.success) {
                console.log(`  ✅ SUCCESS with ${authMethod.name}`);
                console.log(`     Status: ${result.status}`);
                console.log(`     Response:`, JSON.stringify(result.data, null, 2));
                console.log('\n✅ Found working configuration!');
                return;
            } else {
                console.log(`  ❌ ${authMethod.name}: Status ${result.status}`);
                if (result.data) {
                    console.log(`     Response:`, JSON.stringify(result.data, null, 2));
                }
            }
        }
        console.log('');
    }
    
    console.log('❌ No working configuration found.');
    console.log('\nPlease check:');
    console.log('1. Your API key is correct');
    console.log('2. You have API credits/access');
    console.log('3. The RunwayML API endpoint format');
    console.log('4. RunwayML API documentation for current authentication method');
}

runTests().catch(console.error);

