const router = require('express').Router();
const path   = require('path');
const fs     = require('fs');
const { analytics } = require('../lib/store');

const RESUME_PATH = process.env.RESUME_PATH
  || path.join(__dirname, '..', 'public', 'resume.pdf');

/* GET /api/resume/download — track + stream the PDF */
router.get('/download', async (req, res) => {
  if (!fs.existsSync(RESUME_PATH)) {
    return res.status(404).json({ error: 'Resume file not found on server' });
  }

  try {
    await analytics.increment('resumeDownloads');
    await analytics.pushEvent({ type: 'resume_download', ip: req.ip });
  } catch { /* analytics failure should never block the download */ }

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="Sarthak_Sinha_Resume.pdf"');
  fs.createReadStream(RESUME_PATH).pipe(res);
});

/* GET /api/resume/info */
router.get('/info', async (req, res) => {
  const exists = fs.existsSync(RESUME_PATH);
  try {
    const a = await analytics.getPublic();
    res.json({ available: exists, downloads: a.resumeDownloads, downloadUrl: '/api/resume/download' });
  } catch {
    res.json({ available: exists, downloads: 0, downloadUrl: '/api/resume/download' });
  }
});

module.exports = router;
