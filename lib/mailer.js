const nodemailer = require('nodemailer');

let transport = null;

function getTransport() {
  if (transport) return transport;
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return null;

  transport = nodemailer.createTransport({
    host:   process.env.SMTP_HOST,
    port:   Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth:   { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transport;
}

async function sendContactNotification({ name, email, subject, message }) {
  const t = getTransport();
  if (!t) {
    console.log('[mailer] SMTP not configured — skipping email notification');
    return false;
  }

  await t.sendMail({
    from:    `"Portfolio Bot" <${process.env.SMTP_USER}>`,
    to:      process.env.NOTIFY_EMAIL || process.env.SMTP_USER,
    replyTo: `"${name}" <${email}>`,
    subject: `[Portfolio] ${subject}`,
    html: `
      <div style="font-family:monospace;background:#050A18;color:#e2e8f0;padding:24px;border-radius:8px">
        <h2 style="color:#00d4ff;margin:0 0 12px">New message from portfolio</h2>
        <p><b>Name:</b> ${name}</p>
        <p><b>Email:</b> <a href="mailto:${email}" style="color:#8b5cf6">${email}</a></p>
        <p><b>Subject:</b> ${subject}</p>
        <hr style="border-color:#1e293b;margin:12px 0"/>
        <p style="white-space:pre-wrap">${message}</p>
      </div>`,
  });
  return true;
}

/* Confirmation email to the sender */
async function sendContactConfirmation({ name, email }) {
  const t = getTransport();
  if (!t) return false;

  await t.sendMail({
    from:    `"Sarthak Sinha" <${process.env.SMTP_USER}>`,
    to:      `"${name}" <${email}>`,
    subject: 'Thanks for reaching out!',
    html: `
      <div style="font-family:monospace;background:#050A18;color:#e2e8f0;padding:24px;border-radius:8px">
        <h2 style="color:#00d4ff">Hey ${name},</h2>
        <p>Thanks for dropping a message! I typically respond within 24-48 hours.</p>
        <p style="color:#94a3b8">— Sarthak Sinha</p>
      </div>`,
  });
  return true;
}

module.exports = { sendContactNotification, sendContactConfirmation };
