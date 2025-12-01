// Vercel serverless function wrapper for API routes
const apiRoutes = require('../routes/api');
const express = require('express');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/', apiRoutes);

module.exports = app;

