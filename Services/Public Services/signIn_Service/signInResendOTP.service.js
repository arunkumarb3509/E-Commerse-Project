const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const { ensureEmailConfigured, sendEmail } = require('../../../Configurations/email');
const { getOtpEmailMessage } = require('../otpEmail');

const prisma = new PrismaClient();
const validWorkflows = new Set(['signup', 'signIn', 'forgot password']);

const createError = (status, message, code) => {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
};

const resendOtp = async (rawEmail, type) => {
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';

  if (
    !email ||
    email.length > 100 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !validWorkflows.has(type)
  ) {
    throw createError(400, 'Email and a valid OTP workflow are required');
  }

  try {
    ensureEmailConfigured();

    if (type === 'signup') {
      const [registeredUser, loginAccount] = await Promise.all([
        prisma.userRegistration.findUnique({ where: { email } }),
        prisma.loginAccount.findUnique({ where: { email } }),
      ]);

      if (registeredUser || loginAccount) {
        throw createError(409, 'Email already exists');
      }
    } else {
      const loginAccount = await prisma.loginAccount.findUnique({
        where: { email },
        select: { active: true, expiredDate: true },
      });

      if (!loginAccount) {
        throw createError(404, 'Email does not exist');
      }
      if (!loginAccount.active || (loginAccount.expiredDate && loginAccount.expiredDate <= new Date())) {
        throw createError(403, 'Account is inactive');
      }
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
        workflow: type,
        token: null,
      },
      update: {
        otp,
        createdDate,
        expiredDate,
        verified: false,
        workflow: type,
        token: null,
      },
    });

    await sendEmail({
      to: email,
      ...getOtpEmailMessage(email, otp, type),
    });

    return { message: 'OTP resent to email' };
  } catch (error) {
    if (error.status) {
      throw error;
    }
    console.error('Resend OTP service error:', error.code || 'UNKNOWN');
    throw createError(
      error.code === 'EMAIL_CONFIG_MISSING' ? 503 : 500,
      error.code === 'EMAIL_CONFIG_MISSING'
        ? 'Email service is not configured'
        : 'Error sending OTP email',
      error.code
    );
  }
};

module.exports = {
  resendOtp,
};
