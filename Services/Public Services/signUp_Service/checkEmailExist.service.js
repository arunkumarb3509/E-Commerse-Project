const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const checkEmailExistsService = async (email) => {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (
    !normalizedEmail ||
    normalizedEmail.length > 100 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
  ) {
    return {
      status: 400,
      data: { message: 'A valid email is required' },
    };
  }

  try {
    const [registeredEmail, loginAccount] = await Promise.all([
      prisma.userRegistration.findUnique({ where: { email: normalizedEmail } }),
      prisma.loginAccount.findUnique({ where: { email: normalizedEmail } }),
    ]);

    if (registeredEmail || loginAccount) {
      return {
        status: 200,
        data: { message: 'Email already exists', emailExists: true },
      };
    } else {
      return {
        status: 200,
        data: { message: 'Email does not exist', emailExists: false },
      };
    }
  } catch (error) {
    console.error('Error checking email:', error.code || 'UNKNOWN');
    return {
      status: 500,
      data: { error: 'Internal Server Error' },
    };
  }
};

module.exports = {
  checkEmailExistsService,
};
