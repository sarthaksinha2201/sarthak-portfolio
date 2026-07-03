const router = require('express').Router();
const { body } = require('express-validator');
const { check } = require('../middleware/validate');
const { analytics } = require('../lib/store');

/* POST /api/analytics/pageview */
router.post('/pageview', async (req, res) => {
  try {
    const counts = await analytics.trackVisitor(req.ip);
    res.json({ success: true, ...counts });
  } catch (err) {
    console.error('[analytics] pageview error:', err.message);
    res.json({ success: true, pageViews: 0, uniqueVisitors: 0 });
  }
});

/* POST /api/analytics/section */
router.post('/section',
  body('section').trim().isString().isLength({ min: 1, max: 40 }),
  check,
  async (req, res) => {
    try { await analytics.trackSection(req.body.section); } catch { /* non-critical */ }
    res.json({ success: true });
  }
);

/* POST /api/analytics/project */
router.post('/project',
  body('slug').trim().isString().isLength({ min: 1, max: 80 }),
  check,
  async (req, res) => {
    try { await analytics.trackProject(req.body.slug); } catch { /* non-critical */ }
    res.json({ success: true });
  }
);

/* POST /api/analytics/event */
router.post('/event',
  body('type').trim().isString().isLength({ min: 1, max: 40 }),
  check,
  async (req, res) => {
    try { await analytics.pushEvent({ type: req.body.type, meta: req.body.meta || {} }); } catch { /* non-critical */ }
    res.json({ success: true });
  }
);

/* GET /api/analytics/public */
router.get('/public', async (req, res) => {
  try {
    const data = await analytics.getPublic();
    res.json(data);
  } catch (err) {
    console.error('[analytics] public error:', err.message);
    res.json({ pageViews: 0, uniqueVisitors: 0, resumeDownloads: 0, projectClicks: {} });
  }
});

module.exports = router;
