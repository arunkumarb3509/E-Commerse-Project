const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const verifyForgotOTP = async (rawEmail, rawOtp) => {
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
  const otp = typeof rawOtp === 'string' ? rawOtp.trim() : '';

  if (!email || !otp) {
    return { status: 400, message: 'Email and OTP are required' };
  }

  try {
    const otpRecord = await prisma.oTPVerification.findUnique({
      where: { email },
    });

    if (!otpRecord || otpRecord.workflow !== 'forgot password') {
      return { status: 400, message: 'OTP not found' };
    }

    if (!otpRecord.expiredDate || otpRecord.expiredDate <= new Date()) {
      return { status: 400, message: 'OTP expired' };
    }

    if (otpRecord.otp !== otp) {
      return { status: 400, message: 'Incorrect OTP' };
    }

    if (otpRecord.verified) {
      return { status: 400, message: 'OTP already verified' };
    }

    const result = await prisma.oTPVerification.updateMany({
      where: {
        email,
        otp,
        workflow: 'forgot password',
        verified: false,
        expiredDate: { gt: new Date() },
      },
      data: { verified: true },
    });

    if (result.count !== 1) {
      return { status: 400, message: 'OTP is no longer valid' };
    }

    return { status: 200, message: 'OTP verified successfully' };
  } catch (error) {
    console.error('Forgot password OTP verification error:', error.code || 'UNKNOWN');
    return { status: 500, message: 'Database error' };
  }
};

module.exports = {
  verifyForgotOTP,
};
