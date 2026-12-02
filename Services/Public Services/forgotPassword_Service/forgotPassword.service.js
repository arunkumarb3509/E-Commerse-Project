const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const createError = (status, message) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const resetPassword = async (rawEmail, password) => {
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';

  if (
    !email ||
    typeof password !== 'string' ||
    Buffer.byteLength(password, 'utf8') < 8 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    throw createError(400, 'Email and a valid password are required');
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  return prisma.$transaction(async (tx) => {
    const otpRecord = await tx.oTPVerification.findUnique({
      where: { email },
    });

    if (
      !otpRecord ||
      otpRecord.workflow !== 'forgot password' ||
      !otpRecord.verified ||
      !otpRecord.expiredDate ||
      otpRecord.expiredDate <= new Date()
    ) {
      throw createError(403, 'A verified, unexpired password reset OTP is required');
    }

    const account = await tx.loginAccount.update({
      where: { email },
      data: { password: hashedPassword },
    });

    await tx.oTPVerification.delete({ where: { email } });

    return account;
  });
};

module.exports = {
  resetPassword,
};
