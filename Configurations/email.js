const { Resend } = require('resend');

let resendClient;
let configuredApiKey;

const createEmailError = (message, code) => {
  const error = new Error(message);
  error.code = code;
  return error;
};

const ensureEmailConfigured = () => {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    throw createEmailError(
      'RESEND_API_KEY and EMAIL_FROM must be configured',
      'EMAIL_CONFIG_MISSING'
    );
  }
};

const getResendClient = () => {
  ensureEmailConfigured();

  if (!resendClient || configuredApiKey !== process.env.RESEND_API_KEY) {
    resendClient = new Resend(process.env.RESEND_API_KEY);
    configuredApiKey = process.env.RESEND_API_KEY;
  }

  return resendClient;
};

const getResendErrorCode = (name) =>
  typeof name === 'string' && /^[a-z0-9_-]{1,60}$/i.test(name)
    ? `RESEND_${name.toUpperCase()}`
    : 'RESEND_SEND_FAILED';

const sendEmail = async ({ to, subject, html }) => {
  const client = getResendClient();
  let result;

  try {
    result = await client.emails.send({
      from: process.env.EMAIL_FROM,
      to,
      subject,
      html,
    });
  } catch {
    throw createEmailError('Resend email request failed', 'RESEND_REQUEST_FAILED');
  }

  if (result.error) {
    throw createEmailError(
      'Resend rejected the email',
      getResendErrorCode(result.error.name)
    );
  }

  return result.data;
};

module.exports = {
  ensureEmailConfigured,
  sendEmail,
};
