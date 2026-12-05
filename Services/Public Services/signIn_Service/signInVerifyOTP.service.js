const { PrismaClient } = require('@prisma/client');
const jwt = require('jsonwebtoken');
const { getJwtSecret, hashToken } = require('../../../Configurations/jwt');
const { mergeGuestCartToCustomerTx } = require('../../Private Services/addToCart_Service/addToCart.service');

const prisma = new PrismaClient();

const signInVerifyOtpService = async (rawEmail, otp, guestUserId) => {
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';

  if (!email || typeof otp !== 'string' || !otp.trim()) {
    return { status: 400, data: { message: 'Email and OTP are required' } };
  }

  try {
    const user = await prisma.userRegistration.findUnique({
      where: { email },
      select: { id: true, email: true, customerType: true },
    });

    if (!user) {
      return { status: 400, data: { message: 'User not found' } };
    }

    const now = new Date();

    return await prisma.$transaction(async (tx) => {
      const otpRecord = await tx.oTPVerification.findUnique({
        where: { email },
      });

      if (!otpRecord || otpRecord.workflow !== 'signIn') {
        return { status: 400, data: { message: 'OTP not found' } };
      }

      if (!otpRecord.expiredDate || otpRecord.expiredDate <= now) {
        return { status: 400, data: { message: 'OTP expired' } };
      }

      if (otpRecord.otp !== otp.trim()) {
        return { status: 400, data: { message: 'Incorrect OTP' } };
      }

      if (otpRecord.verified) {
        return { status: 400, data: { message: 'OTP already verified' } };
      }

      const loginAccount = await tx.loginAccount.findUnique({
        where: { email },
        select: { active: true, expiredDate: true },
      });
      if (
        !loginAccount ||
        !loginAccount.active ||
        (loginAccount.expiredDate && loginAccount.expiredDate <= now)
      ) {
        return { status: 403, data: { message: 'Account is inactive' } };
      }

      const token = jwt.sign(
        { email, id: user.id, customerType: user.customerType, purpose: 'session' },
        getJwtSecret(),
        { expiresIn: '24h' }
      );

      const updated = await tx.oTPVerification.updateMany({
        where: {
          email,
          otp: otp.trim(),
          workflow: 'signIn',
          verified: false,
          expiredDate: { gt: now },
        },
        data: { verified: true, token: hashToken(token) },
      });

      if (updated.count !== 1) {
        return { status: 400, data: { message: 'OTP is no longer valid' } };
      }

      if (
        user.customerType === 'customer' &&
        typeof guestUserId === 'string' &&
        guestUserId.trim()
      ) {
        await mergeGuestCartToCustomerTx(tx, guestUserId.trim(), user.id);
      }

      return {
        status: 200,
        data: {
          message: 'OTP verified successfully',
          token,
          user,
        },
      };
    });
  } catch (error) {
    console.error('Sign-in OTP verification error:', error.code || 'UNKNOWN');
    return {
      status: 500,
      data: {
        message: error.code === 'JWT_CONFIG_MISSING'
          ? 'Authentication is not configured'
          : 'Database error',
      },
    };
  }
};

module.exports = {
  signInVerifyOtpService,
};
