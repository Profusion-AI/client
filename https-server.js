const https = require('https');
const fs = require('fs');
const path = require('path');
const express = require('express');

// Create self-signed certificates for testing
// In production, you would use proper certificates from a trusted CA
const options = {
  key: fs.readFileSync(path.join(__dirname, 'server.key')),
  cert: fs.readFileSync(path.join(__dirname, 'server.cert'))
};

// If you don't have certificates yet, you can generate them with:
// openssl req -nodes -new -x509 -keyout server.key -out server.cert

const app = express();

// Serve static files from the 'build' directory if it exists, otherwise from 'public'
const staticDir = fs.existsSync(path.join(__dirname, 'build')) ? 'build' : 'public';
app.use(express.static(path.join(__dirname, staticDir)));

// Serve specific test pages directly
app.get('/media-devices-test.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'media-devices-test.html'));
});

app.get('/enhanced-media-test.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'enhanced-media-test.html'));
});

app.get('/diagnostic-test.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'diagnostic-test.html'));
});

app.get('/media-devices-demo.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'media-devices-demo.html'));
});

app.get('/media-devices-check.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'media-devices-check.js'));
});

// Serve index.html for other routes (for SPA routing)
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, staticDir, 'index.html'));
});

const PORT = process.env.PORT || 3443;

https.createServer(options, app).listen(PORT, () => {
  console.log(`HTTPS Server running on port ${PORT}`);
  console.log(`Access at https://localhost:${PORT}`);
  console.log(`For LAN access, use https://YOUR_LOCAL_IP:${PORT}`);
  console.log(`Note: You may need to accept the self-signed certificate warning in your browser`);
});