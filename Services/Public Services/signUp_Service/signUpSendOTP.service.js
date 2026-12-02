const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const { getTransporter, sendEmail } = require('../../../Configurations/email');
const prisma = new PrismaClient();

const signUpSentOTPService = async (req) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';

  if (!email || email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      status: 400,
      body: { message: 'A valid email is required' },
    };
  }

  try {
    getTransporter();

    const [existingUser, existingAccount] = await Promise.all([
      prisma.userRegistration.findUnique({ where: { email } }),
      prisma.loginAccount.findUnique({ where: { email } }),
    ]);

    if (existingUser || existingAccount) {
      return {
        status: 200,
        body: { message: 'Email already exists', emailExists: true },
      };
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const createdDate = new Date();
    const expiredDate = new Date(createdDate.getTime() + 5 * 60000);

    await prisma.oTPVerification.upsert({
      where: { email },
      create: {
        email,
        otp,
        createdDate,
        expiredDate,
        verified: false,
        workflow: 'signup',
        token: null,
      },
      update: {
        otp,
        createdDate,
        expiredDate,
        verified: false,
        workflow: 'signup',
        token: null,
      },
    });

    await sendEmail({
      to: email,
      subject: 'Your Signup OTP Code',
      html: getOtpEmailTemplate(email, otp),
    });

    return {
      status: 200,
      body: { message: 'OTP sent to email', isOTPSendMessage: true },
    };
  } catch (error) {
    console.error('Signup OTP service error:', error.code || 'UNKNOWN');
    return {
      status: error.code === 'EMAIL_CONFIG_MISSING' ? 503 : 500,
      body: {
        message: error.code === 'EMAIL_CONFIG_MISSING'
          ? 'Email service is not configured'
          : 'Error sending OTP email',
      },
    };
  }
};

const getOtpEmailTemplate = (email, otp) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>OTP</title>
</head>
<body>
  <div>
    <div>FASHION FLAIR</div>
    <div>
      <h4>Your Email: ${email}</h4>
      <h4>Signup OTP Code: ${otp}</h4>
      <p>It will expire in 5 minutes.</p>
    </div>
  </div>
</body>
</html>
`;

module.exports = {
  signUpSentOTPService,
};
