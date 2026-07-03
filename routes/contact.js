const router   = require('express').Router();
const { body } = require('express-validator');
const { v4: uuid } = require('uuid');
const { check }    = require('../middleware/validate');
const { messages, analytics } = require('../lib/store');
const { sendContactNotification, sendContactConfirmation } = require('../lib/mailer');

const rules = [
  body('name')   .trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2–80 chars'),
  body('email')  .trim().isEmail().normalizeEmail().withMessage('Valid email required'),
  body('subject').trim().isLength({ min: 3, max: 120 }).withMessage('Subject must be 3–120 chars'),
  body('message').trim().isLength({ min: 10, max: 3000 }).withMessage('Message must be 10–3000 chars'),
];

/* POST /api/contact */
router.post('/', rules, check, async (req, res) => {
  const { name, email, subject, message } = req.body;

  const msg = {
    id:        uuid(),
    name,
    email,
    subject,
    message,
    ip:        req.ip,
    userAgent: req.headers['user-agent'] || '',
    read:      false,
    createdAt: new Date().toISOString(),
  };

  try {
    await messages.save(msg);
    await analytics.increment('contactFormSubmits');
    await analytics.pushEvent({ type: 'contact', name, subject });

    /* Fire-and-forget emails — don't let SMTP failure block the response */
    Promise.allSettled([
      sendContactNotification({ name, email, subject, message }),
      sendContactConfirmation({ name, email }),
    ]).then(results => {
      results.forEach((r, i) => {
        if (r.status === 'rejected') console.warn(`[mailer] email ${i} failed:`, r.reason?.message);
      });
    });

    res.status(201).json({ success: true, message: "Message received! I'll get back to you soon." });
  } catch (err) {
    console.error('[contact] save failed:', err);
    res.status(500).json({ error: 'Failed to save message. Please email me directly.' });
  }
});

module.exports = router;
