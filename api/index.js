// Vercel serverless function wrapper for API routes
require('dotenv').config();
const apiRoutes = require('../routes/api');
const express = require('express');

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API routes - mount at /api since Vercel preserves the full path
app.use('/api', apiRoutes);

// Global error handler - ensure all errors return JSON
app.use((err, req, res, next) => {
    console.error('❌ [API Error Handler]', err);
    
    // If headers already sent, delegate to default handler
    if (res.headersSent) {
        return next(err);
    }
    
    // Always return JSON error responses
    res.status(err.status || 500).json({
        error: err.message || 'Internal server error',
        status: err.status || 500
    });
});

// Export handler for Vercel - use @vercel/node adapter
module.exports = app;

