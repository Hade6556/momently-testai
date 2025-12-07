require('dotenv').config();
const express = require('express');
const path = require('path');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API routes - MUST be before static file serving
app.use('/api', apiRoutes);

// API 404 handler - return JSON instead of HTML (must be after API routes but before static)
app.use('/api/*', (req, res) => {
    console.error(`\n❌ [Server] API route not found: ${req.method} ${req.originalUrl}`);
    res.status(404).json({ 
        error: 'API route not found', 
        path: req.originalUrl,
        method: req.method
    });
});

// Serve static files from public folder (for Vercel compatibility)
// This serves files from public/ at root level (e.g., /css/styles.css, /js/script.js, /media/logo.svg)
app.use(express.static(path.join(__dirname, 'public')));

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Serve the main HTML file
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Serve dashboard
app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'dashboard.html'));
});

// Serve pricing, terms, privacy pages
app.get('/pricing', (req, res) => {
  res.sendFile(path.join(__dirname, 'pricing.html'));
});

app.get('/terms', (req, res) => {
  res.sendFile(path.join(__dirname, 'terms.html'));
});

app.get('/privacy', (req, res) => {
  res.sendFile(path.join(__dirname, 'privacy.html'));
});

// Catch-all for 404s (after all other routes) - silently ignore common bot paths
app.use((req, res) => {
  // List of common bot/scanner paths to ignore
  const botPaths = ['/wordpress', '/wp-admin', '/wp-login', '/phpmyadmin', '/admin', '/.env', '/administrator'];
  const isBotRequest = botPaths.some(path => req.path.toLowerCase().includes(path.toLowerCase()));
  
  // Only log real 404s, not bot requests
  if (!isBotRequest) {
    console.log(`404 Not Found: ${req.method} ${req.path}`);
  }
  
  res.status(404).send('Not Found');
});

// Export app for Vercel serverless
module.exports = app;

// Only start server if not in Vercel environment
if (process.env.VERCEL !== '1') {
  // Handle server errors gracefully BEFORE starting
  const server = app.listen(PORT, () => {
    // Log all API routes for debugging (after server starts)
    console.log('\n📋 Registered API routes:');
    console.log('   POST /api/upload');
    console.log('   POST /api/generate');
    console.log('   POST /api/create-checkout-session');
    console.log('   POST /api/verify-payment');
    console.log('   GET  /api/config');
    console.log('   GET  /api/status/:jobId');
    console.log('   GET  /api/job/:jobId/images');
    console.log('   GET  /api/download/:jobId');
    console.log(`\n✅ Server running on http://localhost:${PORT}`);
    console.log(`📊 Dashboard: http://localhost:${PORT}/dashboard`);
    console.log(`\n📝 All API requests and errors will be logged here in this console.\n`);
    console.log(`⚠️  Make sure to keep this terminal window open to see error messages!\n`);
  }).on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`\n❌ Error: Port ${PORT} is already in use.`);
      console.error(`   Another server is already running on port ${PORT}.`);
      console.error(`   If using nodemon, it should handle restarts automatically.`);
      console.error(`   If the error persists, stop the server (Ctrl+C) and restart manually.\n`);
      process.exit(1);
    } else {
      console.error('\n❌ Server error:', error);
      process.exit(1);
    }
  });
}

