const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Allow requests from your GitHub Pages site
// Replace YOUR_GITHUB_USERNAME with your actual username after deploy
const ALLOWED_ORIGINS = [
  process.env.ALLOWED_ORIGIN,         // set this in Railway env vars
  'http://localhost',                  // for local testing
  'http://127.0.0.1',
].filter(Boolean);

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (e.g. direct browser file open)
    if (!origin) return callback(null, true);
    // Allow any github.io subdomain
    if (origin.endsWith('.github.io')) return callback(null, true);
    // Allow explicitly listed origins
    if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
    callback(new Error('Not allowed by CORS'));
  }
}));

app.use(express.json({ limit: '10kb' }));

// Health check — Railway uses this to confirm the server is running
app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'Painter Growth GMB Proxy' });
});

// Main proxy endpoint
app.post('/api/generate', async (req, res) => {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'API key not configured on server.' });
  }

  const { prompt } = req.body;

  if (!prompt || typeof prompt !== 'string' || prompt.length > 8000) {
    return res.status(400).json({ error: 'Invalid prompt.' });
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      return res.status(response.status).json({
        error: err?.error?.message || `Anthropic API error ${response.status}`
      });
    }

    const data = await response.json();
    const text = data?.content?.[0]?.text || '';
    res.json({ text });

  } catch (err) {
    console.error('Proxy error:', err);
    res.status(500).json({ error: 'Server error. Please try again.' });
  }
});

app.listen(PORT, () => {
  console.log(`Painter Growth proxy running on port ${PORT}`);
});
