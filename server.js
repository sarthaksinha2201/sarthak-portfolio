require('dotenv').config();

const express    = require('express');
const cors       = require('cors');
const helmet     = require('helmet');
const morgan     = require('morgan');
const path       = require('path');
const fs         = require('fs');
const rateLimit  = require('express-rate-limit');

const app  = express();
const PORT = process.env.PORT || 3000;

/* ── Security headers (disable CSP so inline scripts still work) ── */
app.use(helmet({ contentSecurityPolicy: false }));

/* ── CORS ── */
const corsOrigins = (process.env.CORS_ORIGIN || '*').split(',').map(s => s.trim());
app.use(cors({
  origin: corsOrigins.includes('*') ? '*' : corsOrigins,
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

/* ── Request logging ── */
/* File logging is skipped on Vercel (read-only filesystem) */
const IS_VERCEL = !!process.env.VERCEL;
if (!IS_VERCEL) {
  try {
    const logStream = fs.createWriteStream(path.join(__dirname, 'logs', 'access.log'), { flags: 'a' });
    app.use(morgan('combined', { stream: logStream }));
  } catch {
    console.warn('[server] Could not open log file — skipping file logging');
  }
}
if (process.env.NODE_ENV !== 'production') app.use(morgan('dev'));

/* ── Body parsing ── */
app.use(express.json({ limit: '16kb' }));
app.use(express.urlencoded({ extended: true, limit: '16kb' }));

/* ── IP trust (for rate limiting / analytics behind proxy) ── */
app.set('trust proxy', 1);

/* ── Rate limiters ── */
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests from this IP, please try again later.' },
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: { error: 'Too many API requests. Please slow down.' },
});

const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, /* 1 hour */
  max: 5,
  message: { error: 'Contact form limit reached. Please try again in an hour.' },
});

const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: 'Too many admin requests.' },
});

app.use(globalLimiter);

/* ── API Routes ── */
app.use('/api/contact',   contactLimiter, require('./routes/contact'));
app.use('/api/analytics', apiLimiter,     require('./routes/analytics'));
app.use('/api/github',    apiLimiter,     require('./routes/github'));
app.use('/api/resume',    apiLimiter,     require('./routes/resume'));
app.use('/api/admin',     adminLimiter,   require('./routes/admin'));

/* ── Health check (no rate limit) ── */
app.get('/api/health', (req, res) => {
  res.json({
    status:    'ok',
    timestamp: new Date().toISOString(),
    uptime:    `${Math.floor(process.uptime())}s`,
    version:   process.version,
  });
});

/* ── API 404 catch ── */
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

/* ── Serve static frontend ── */
app.use(express.static(path.join(__dirname, 'public')));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

/* ── Global error handler ── */
app.use((err, req, res, _next) => {
  console.error('[error]', err.stack);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

/* ── Start (skipped on Vercel — it imports the exported app directly) ── */
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`\n  🚀  Portfolio server running at http://localhost:${PORT}`);
    console.log(`  📋  API:   http://localhost:${PORT}/api/health`);
    console.log(`  🔒  Admin: http://localhost:${PORT}/api/admin/login`);
    console.log(`  🌐  Site:  http://localhost:${PORT}\n`);
  });
}

module.exports = app;
