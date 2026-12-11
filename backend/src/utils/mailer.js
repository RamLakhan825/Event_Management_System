const nodemailer = require('nodemailer');

let transporter;

// Never throws: an email problem must not break the registration.
async function sendConfirmationEmail({ to, event, registration }) {
  if (!to || !process.env.SMTP_HOST || process.env.NODE_ENV === 'test') return;

  try {
    if (!transporter) {
      transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      });
    }

    await transporter.sendMail({
      from: process.env.MAIL_FROM,
      to,
      subject: `Registration confirmed: ${event.name}`,
      text:
        `Hi ${registration.name || ''},\n\n` +
        `You are registered for ${event.name}.\n` +
        `Registration ID: ${registration.registrationId}\n` +
        `Ticket: ${registration.ticketCategoryName}\n` +
        `Date: ${new Date(event.date).toDateString()} ${event.startTime || ''}\n` +
        `Venue: ${event.venue || event.mode}\n\nSee you there!`,
    });
  } catch (err) {
    console.error('Email failed:', err.message);
  }
}

module.exports = { sendConfirmationEmail };