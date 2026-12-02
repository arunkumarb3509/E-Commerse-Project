const nodemailer = require('nodemailer');

let transporter;
let configuredUser;
let configuredPassword;

const getTransporter = () => {
  const { EMAIL_USER, EMAIL_PASS } = process.env;

  if (!EMAIL_USER || !EMAIL_PASS) {
    const error = new Error('EMAIL_USER and EMAIL_PASS must be configured');
    error.code = 'EMAIL_CONFIG_MISSING';
    throw error;
  }

  if (
    !transporter ||
    configuredUser !== EMAIL_USER ||
    configuredPassword !== EMAIL_PASS
  ) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: EMAIL_USER,
        pass: EMAIL_PASS,
      },
    });
    configuredUser = EMAIL_USER;
    configuredPassword = EMAIL_PASS;
  }

  return transporter;
};

const sendEmail = (message) =>
  getTransporter().sendMail({
    ...message,
    from: process.env.EMAIL_USER,
  });

module.exports = {
  getTransporter,
  sendEmail,
};
