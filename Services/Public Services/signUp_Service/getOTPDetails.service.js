const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const getOTPDetailsService = async (req) => {
  const email = typeof req.params.email === 'string'
    ? req.params.email.trim().toLowerCase()
    : '';

  if (!email) {
    return {
      status: 400,
      body: { message: 'Email is required' },
    };
  }

  try {
    const otpDetails = await prisma.oTPVerification.findUnique({
      where: { email },
      select: {
        email: true,
        createdDate: true,
        expiredDate: true,
        verified: true,
        workflow: true,
      },
    });

    if (!otpDetails) {
      return {
        status: 404,
        body: { message: 'OTP details not found' },
      };
    }

    return {
      status: 200,
      body: otpDetails,
    };
  } catch (error) {
    console.error('OTP details service error:', error.code || 'UNKNOWN');
    return {
      status: 500,
      body: { message: 'Database error' },
    };
  }
};

module.exports = {
  getOTPDetailsService,
};
