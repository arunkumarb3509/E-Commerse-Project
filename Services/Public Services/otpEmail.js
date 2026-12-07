const logoUrl = 'https://shiny-fox-650360.netlify.app/assets/brand/logo-dark.svg';

const templates = {
  signup: {
    subject: 'Verify your Fashion Flair account',
    heading: 'Verify your email address',
    description: 'Use this one-time code to complete your Fashion Flair account registration.',
  },
  signIn: {
    subject: 'Your Fashion Flair sign-in code',
    heading: 'Sign in to Fashion Flair',
    description: 'Use this one-time code to securely sign in to your account.',
  },
  'forgot password': {
    subject: 'Reset your Fashion Flair password',
    heading: 'Reset your password',
    description: 'Use this one-time code to continue resetting the password for your Fashion Flair account.',
  },
};

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[character]));

const getOtpEmailMessage = (email, otp, workflow) => {
  const template = templates[workflow];
  if (!template) {
    throw new Error(`Unsupported OTP email workflow: ${workflow}`);
  }

  return {
    subject: template.subject,
    html: `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${template.heading}</title>
  <style>
    @media screen and (max-width: 600px) {
      .email-container { width: 100% !important; }
      .email-content { padding: 32px 22px !important; }
      .otp-code { font-size: 30px !important; letter-spacing: 7px !important; }
    }
  </style>
</head>
<body style="margin:0; padding:0; background-color:#f1f5f4; font-family:Arial, Helvetica, sans-serif; color:#17212b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%; background-color:#f1f5f4;">
    <tr>
      <td align="center" style="padding:36px 12px;">
        <table role="presentation" class="email-container" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%; max-width:600px; background-color:#ffffff; border:1px solid #e3e9e7; border-radius:12px; overflow:hidden;">
          <tr>
            <td align="center" style="padding:24px 20px; background-color:#ffffff; border-bottom:1px solid #edf1ef;">
              <img src="${logoUrl}" width="220" height="48" alt="Fashion Flair" style="display:block; width:220px; max-width:100%; height:auto; border:0; outline:none; text-decoration:none;">
            </td>
          </tr>
          <tr>
            <td class="email-content" style="padding:42px 48px 36px;">
              <p style="margin:0 0 12px; color:#059669; font-size:12px; line-height:18px; font-weight:bold; letter-spacing:1.6px; text-transform:uppercase;">Fashion Flair account security</p>
              <h1 style="margin:0 0 14px; color:#0f172a; font-size:26px; line-height:34px; font-weight:700;">${template.heading}</h1>
              <p style="margin:0 0 28px; color:#52616b; font-size:15px; line-height:24px;">${template.description}</p>
              <p style="margin:0 0 10px; color:#52616b; font-size:13px; line-height:20px;">Your verification code</p>
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px; background-color:#f5f8f7; border:1px solid #e5eeea; border-radius:8px;">
                <tr>
                  <td class="otp-code" style="padding:16px 24px; color:#0f172a; font-family:Arial, Helvetica, sans-serif; font-size:34px; line-height:42px; font-weight:700; letter-spacing:10px; white-space:nowrap;">${escapeHtml(otp)}</td>
                </tr>
              </table>
              <p style="margin:0 0 22px; color:#6b7780; font-size:13px; line-height:20px;">Requested for <strong style="color:#34424a;">${escapeHtml(email)}</strong></p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%; margin:0 0 18px; background-color:#fff8e8; border-left:3px solid #e9b44c;">
                <tr>
                  <td style="padding:13px 15px; color:#6e582b; font-size:13px; line-height:20px;"><strong>This code expires in 5 minutes.</strong> For your security, never share this OTP with anyone.</td>
                </tr>
              </table>
              <p style="margin:0; color:#6b7780; font-size:13px; line-height:20px;">If you did not request this code, you can safely ignore this email.</p>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:20px 24px; background-color:#f8faf9; border-top:1px solid #edf1ef;">
              <p style="margin:0 0 5px; color:#0f172a; font-size:13px; line-height:20px; font-weight:700; letter-spacing:1px;">FASHION FLAIR</p>
              <p style="margin:0; color:#7a858c; font-size:12px; line-height:18px;">Style that feels like you.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`,
  };
};

module.exports = {
  getOtpEmailMessage,
};
