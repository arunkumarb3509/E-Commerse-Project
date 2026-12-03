const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const { getTransporter, sendEmail } = require('../../../Configurations/email');

const prisma = new PrismaClient();

const signInSendOtpService = async (rawEmail, password) => {
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';

  if (
    !email ||
    email.length > 100 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    typeof password !== 'string' ||
    !password
  ) {
    return {
      status: 400,
      data: { message: 'Email and password are required' },
    };
  }

  try {
    getTransporter();

    const user = await prisma.loginAccount.findUnique({
      where: { email },
    });

    if (!user) {
      return {
        status: 404,
        data: { message: 'Email not found', inCorrectMail: true },
      };
    }

    if (
      !user.active ||
      (user.expiredDate && user.expiredDate <= new Date())
    ) {
      return {
        status: 403,
        data: { message: 'Account is inactive or blocked' },
      };
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return {
        status: 401,
        data: {
          message: 'Incorrect password',
          inCorrectMessage: true,
        },
      };
    }

    const registeredUser = await prisma.userRegistration.findUnique({
      where: { email },
    });
    if (!registeredUser) {
      return {
        status: 404,
        data: { message: 'Email not found' },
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
        workflow: 'signIn',
        token: null,
      },
      update: {
        otp,
        createdDate,
        expiredDate,
        verified: false,
        workflow: 'signIn',
        token: null,
      },
    });

    await sendEmail({
      to: email,
      subject: 'Your SignIn OTP Code',
      html: `
        <div>
          <div>FASHION FLAIR</div>
          <div>
            <h4>Your Email: ${email}</h4>
            <h4>SignIn OTP Code: ${otp}</h4>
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
    console.error('Sign-in OTP service error:', error.code || 'UNKNOWN');
    return {
      status: error.code === 'EMAIL_CONFIG_MISSING' ? 503 : 500,
      data: {
        message: error.code === 'EMAIL_CONFIG_MISSING'
          ? 'Email service is not configured'
          : 'Something went wrong while sending OTP',
      },
    };
  }
};

module.exports = {
  signInSendOtpService,
};
