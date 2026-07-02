const router  = require('express').Router();
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const { param } = require('express-validator');
const { check } = require('../middleware/validate');
const { requireAdmin } = require('../middleware/auth');
const { messages, analytics } = require('../lib/store');
const cache = require('../lib/cache');

const SECRET  = () => process.env.JWT_SECRET     || 'dev-secret';
const EXPIRES = () => process.env.JWT_EXPIRES_IN || '8h';

/* ── POST /api/admin/login ── */
router.post('/login', async (req, res) => {
  const { password } = req.body;
  if (!password) return res.status(400).json({ error: 'Password required' });

  const hash = process.env.ADMIN_PASSWORD_HASH;
  if (!hash) {
    /* Dev mode: accept any password when no hash configured */
    if (process.env.NODE_ENV === 'production') {
      return res.status(503).json({ error: 'Admin not configured' });
    }
  } else {
    const ok = await bcrypt.compare(password, hash);
    if (!ok) return res.status(401).json({ error: 'Wrong password' });
  }

  const token = jwt.sign({ role: 'admin' }, SECRET(), { expiresIn: EXPIRES() });
  res.json({ token, expiresIn: EXPIRES() });
});

/* All routes below require a valid admin JWT */
router.use(requireAdmin);

/* ── GET /api/admin/messages ── */
router.get('/messages', (req, res) => {
  const all  = messages.getAll();
  const page = Math.max(1, Number(req.query.page) || 1);
  const per  = Math.min(50, Number(req.query.per) || 20);
  const unread = req.query.unread === 'true';

  const filtered = unread ? all.filter(m => !m.read) : all;
  const total    = filtered.length;
  const items    = filtered.slice((page - 1) * per, page * per);

  res.json({ total, page, per, unreadCount: all.filter(m => !m.read).length, messages: items });
});

/* ── PATCH /api/admin/messages/:id/read ── */
router.patch('/messages/:id/read',
  param('id').isUUID(), check,
  (req, res) => {
    const ok = messages.markRead(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Message not found' });
    res.json({ success: true });
  }
);

/* ── DELETE /api/admin/messages/:id ── */
router.delete('/messages/:id',
  param('id').isUUID(), check,
  (req, res) => {
    const ok = messages.delete(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Message not found' });
    res.json({ success: true });
  }
);

/* ── GET /api/admin/analytics ── full analytics dump */
router.get('/analytics', (req, res) => {
  res.json(analytics.get());
});

/* ── DELETE /api/admin/analytics/events ── clear event log */
router.delete('/analytics/events', (req, res) => {
  const a = analytics.get();
  a.events = [];
  analytics.save(a);
  res.json({ success: true, message: 'Event log cleared' });
});

/* ── POST /api/admin/cache/flush ── clear GitHub cache */
router.post('/cache/flush', (req, res) => {
  cache.flush();
  res.json({ success: true, message: 'Cache flushed' });
});

/* ── GET /api/admin/status ── server health for admin */
router.get('/status', (req, res) => {
  const a  = analytics.get();
  const ms = messages.getAll();
  res.json({
    uptime:         process.uptime(),
    memoryMB:       (process.memoryUsage().heapUsed / 1_048_576).toFixed(1),
    nodeVersion:    process.version,
    env:            process.env.NODE_ENV || 'development',
    totalMessages:  ms.length,
    unreadMessages: ms.filter(m => !m.read).length,
    pageViews:      a.pageViews,
    uniqueVisitors: a.uniqueVisitors,
    resumeDownloads: a.resumeDownloads,
  });
});

module.exports = router;
