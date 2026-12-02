const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const { getTransporter, sendEmail } = require('../../../Configurations/email');

const prisma = new PrismaClient();

const sendForgotOTP = async (rawEmail) => {
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';

  if (
    !email ||
    email.length > 100 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return { status: 400, data: { message: 'A valid email is required' } };
  }

  try {
    getTransporter();

    const user = await prisma.loginAccount.findUnique({
      where: { email },
    });

    if (!user || !user.active || (user.expiredDate && user.expiredDate <= new Date())) {
      return {
        status: 400,
        data: { message: 'Email does not exist', emailExists: false },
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
        workflow: 'forgot password',
        token: null,
      },
      update: {
        otp,
        createdDate,
        expiredDate,
        verified: false,
        workflow: 'forgot password',
        token: null,
      },
    });

    await sendEmail({
      to: email,
      subject: 'Your Forgot Password OTP Code',
      html: `
        <div>
          <div>FASHION FLAIR</div>
          <div>
            <h4>Your Email: ${email}</h4>
            <h4>Forgot Password OTP Code: ${otp}</h4>
            <p>It will expire in 5 minutes.</p>
          </div>
        </div>
      `,
    });

    return {
      status: 200,
      data: { message: 'OTP sent to email', isOTPSendMessage: true },
    };
  } catch (error) {
    console.error('Forgot password OTP service error:', error.code || 'UNKNOWN');
    return {
      status: error.code === 'EMAIL_CONFIG_MISSING' ? 503 : 500,
      data: {
        message: error.code === 'EMAIL_CONFIG_MISSING'
          ? 'Email service is not configured'
          : 'Error sending OTP email',
      },
    };
  }
};

module.exports = {
  sendForgotOTP,
};
