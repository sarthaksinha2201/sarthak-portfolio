const router = require('express').Router();
const { body, param } = require('express-validator');
const { check }       = require('../middleware/validate');
const { analytics }   = require('../lib/store');

/* POST /api/analytics/pageview — called once on page load */
router.post('/pageview', (req, res) => {
  const ip = req.ip;
  const counts = analytics.trackVisitor(ip);
  res.json({ success: true, ...counts });
});

/* POST /api/analytics/section — track when a section enters viewport */
router.post('/section',
  body('section').trim().isString().isLength({ min: 1, max: 40 }),
  check,
  (req, res) => {
    analytics.trackSection(req.body.section);
    res.json({ success: true });
  }
);

/* POST /api/analytics/project — track project card clicks */
router.post('/project',
  body('slug').trim().isString().isLength({ min: 1, max: 80 }),
  check,
  (req, res) => {
    analytics.trackProject(req.body.slug);
    res.json({ success: true });
  }
);

/* POST /api/analytics/event — generic custom event */
router.post('/event',
  body('type').trim().isString().isLength({ min: 1, max: 40 }),
  check,
  (req, res) => {
    analytics.pushEvent({ type: req.body.type, meta: req.body.meta || {} });
    res.json({ success: true });
  }
);

/* GET /api/analytics/public — safe subset for the frontend visitor counter */
router.get('/public', (req, res) => {
  const a = analytics.get();
  res.json({
    pageViews:      a.pageViews,
    uniqueVisitors: a.uniqueVisitors,
    resumeDownloads: a.resumeDownloads,
    projectClicks:  a.projectClicks,
  });
});

module.exports = router;
