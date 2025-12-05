const nodemailer = require('nodemailer');
const config = require('../config');

let transporter;

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: config.email.fromAddress,
        pass: config.email.apiKey
      }
    });
  }
  return transporter;
}

async function sendEmail({ to, subject, text, html }) {
  if (config.email.provider !== 'nodemailer') {
    return;
  }

  const transport = getTransporter();

  try {
    const info = await transport.sendMail({
      from: config.email.fromAddress,
      to,
      subject,
      text,
      html
    });
    console.log('Email sent via nodemailer', { to, messageId: info.messageId });
  } catch (err) {
    console.error('Email send error via nodemailer', err);
  }
}

module.exports = {
  sendEmail
};
