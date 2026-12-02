const { PrismaClient } = require('@prisma/client');
const jwt = require('jsonwebtoken');
const { getJwtSecret, hashToken } = require('../../../Configurations/jwt');

const prisma = new PrismaClient();

const signUpVerifyOTPService = async (req) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const otp = typeof req.body.otp === 'string' ? req.body.otp.trim() : '';

  if (!email || !otp) {
    return {
      status: 400,
      body: { message: 'Email and OTP are required' },
    };
  }

  try {
    const otpRecord = await prisma.oTPVerification.findUnique({
      where: { email },
    });

    if (!otpRecord || otpRecord.workflow !== 'signup') {
      return {
        status: 400,
        body: { message: 'OTP not found' },
      };
    }

    if (!otpRecord.expiredDate || otpRecord.expiredDate <= new Date()) {
      return {
        status: 400,
        body: { message: 'OTP expired' },
      };
    }

    if (otpRecord.otp !== otp) {
      return {
        status: 400,
        body: { message: 'Incorrect OTP' },
      };
    }

    if (otpRecord.verified) {
      return {
        status: 400,
        body: { message: 'OTP already verified' },
      };
    }

    const token = jwt.sign(
      { email, verified: true, purpose: 'signup' },
      getJwtSecret(),
      { expiresIn: '5m' }
    );

    const updateResult = await prisma.oTPVerification.updateMany({
      where: {
        email,
        otp,
        workflow: 'signup',
        verified: false,
        expiredDate: { gt: new Date() },
      },
      data: { verified: true, token: hashToken(token) },
    });

    if (updateResult.count !== 1) {
      return {
        status: 400,
        body: { message: 'OTP is no longer valid' },
      };
    }

    return {
      status: 200,
      body: {
        message: 'OTP verified successfully',
        token,
      },
    };
  } catch (error) {
    console.error('Signup OTP verification error:', error.code || 'UNKNOWN');
    return {
      status: 500,
      body: {
        message: error.code === 'JWT_CONFIG_MISSING'
          ? 'Authentication is not configured'
          : 'Database error',
      },
    };
  }
};

module.exports = {
  signUpVerifyOTPService,
};
