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

// Export handler for Vercel - use @vercel/node adapter
module.exports = app;

