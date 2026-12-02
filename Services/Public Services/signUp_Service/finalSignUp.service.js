const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { getJwtSecret, hashToken } = require('../../../Configurations/jwt');

const prisma = new PrismaClient();

const signUpService = async (req) => {
  const {
    firstName,
    lastName,
    email: rawEmail,
    phone,
    password,
    customer_type: customerTypeInput,
    address,
    state,
    city,
    zip_code: zipCode,
  } = req.body;

  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
  const customerType = typeof customerTypeInput === 'string'
    ? customerTypeInput.trim().toLowerCase()
    : '';
  const signupFields = {
    firstName,
    lastName,
    email: rawEmail,
    phone,
    customer_type: customerTypeInput,
    address,
    state,
    city,
    zip_code: zipCode,
  };
  const invalidFields = Object.entries(signupFields)
    .filter(([, value]) => typeof value === 'string' && value.includes('\u0000'))
    .map(([field]) => field);
  const authorization = req.headers.authorization || '';
  const tokenMatch = authorization.match(/^Bearer\s+(\S+)$/i);

  if (invalidFields.length > 0) {
    return {
      status: 400,
      body: {
        message: 'Invalid NULL character in signup data',
        fields: invalidFields,
      },
    };
  }

  if (!tokenMatch) {
    return {
      status: 400,
      body: { message: 'Authorization token missing' },
    };
  }

  if (
    typeof firstName !== 'string' ||
    !firstName.trim() ||
    firstName.trim().length > 255 ||
    typeof lastName !== 'string' ||
    !lastName.trim() ||
    lastName.trim().length > 255 ||
    email.length > 100 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    typeof password !== 'string' ||
    Buffer.byteLength(password, 'utf8') < 8 ||
    Buffer.byteLength(password, 'utf8') > 72 ||
    !['customer', 'seller'].includes(customerType)
  ) {
    return {
      status: 400,
      body: { message: 'Required registration details are invalid' },
    };
  }

  if (
    customerType === 'seller' &&
    (typeof address !== 'string' || !address.trim() ||
      address.trim().length > 255 ||
      typeof state !== 'string' || !state.trim() ||
      state.trim().length > 255 ||
      typeof city !== 'string' || !city.trim() ||
      city.trim().length > 100 ||
      (zipCode !== undefined && zipCode !== null && String(zipCode).length > 50))
  ) {
    return {
      status: 400,
      body: { message: 'Address, state, and city are required for seller registration' },
    };
  }

  let claims;
  try {
    claims = jwt.verify(tokenMatch[1], getJwtSecret());
  } catch (error) {
    return {
      status: error.code === 'JWT_CONFIG_MISSING' ? 500 : 401,
      body: {
        message: error.code === 'JWT_CONFIG_MISSING'
          ? 'Authentication is not configured'
          : 'Invalid or expired authorization token',
      },
    };
  }

  if (
    claims.email !== email ||
    claims.verified !== true ||
    claims.purpose !== 'signup'
  ) {
    return {
      status: 401,
      body: { message: 'Invalid email or token' },
    };
  }

  const tokenHash = hashToken(tokenMatch[1]);

  try {
    const otpRecord = await prisma.oTPVerification.findUnique({
      where: { email },
    });

    if (
      !otpRecord ||
      otpRecord.workflow !== 'signup' ||
      otpRecord.verified !== true ||
      (otpRecord.token !== tokenMatch[1] && otpRecord.token !== tokenHash) ||
      !otpRecord.expiredDate ||
      otpRecord.expiredDate <= new Date()
    ) {
      return {
        status: 401,
        body: { message: 'Invalid email or token' },
      };
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const createdDate = new Date();
    const expiredDate = new Date(createdDate.getTime() + 60 * 24 * 60 * 60 * 1000);
    const roleName = customerType === 'customer' ? 'Customer' : 'Seller';

    return await prisma.$transaction(async (tx) => {
      const existingUser = await tx.userRegistration.findUnique({ where: { email } });
      const existingAccount = await tx.loginAccount.findUnique({ where: { email } });

      if (existingUser || existingAccount) {
        return {
          status: 200,
          body: { message: 'Email already exists', afterEmailExists: true },
        };
      }

      const currentOtp = await tx.oTPVerification.findUnique({ where: { email } });
      if (
        !currentOtp ||
        currentOtp.workflow !== 'signup' ||
        currentOtp.verified !== true ||
        (currentOtp.token !== tokenMatch[1] && currentOtp.token !== tokenHash) ||
        !currentOtp.expiredDate ||
        currentOtp.expiredDate <= new Date()
      ) {
        return {
          status: 401,
          body: { message: 'Invalid email or token' },
        };
      }

      const role = await tx.role.upsert({
        where: { role_name: roleName },
        create: {
          role_name: roleName,
          description: roleName === 'Customer'
            ? 'Regular customer with basic access'
            : 'Seller with additional access for managing their store',
          role_type: 'System',
        },
        update: {},
      });

      const newUser = await tx.userRegistration.create({
        data: {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email,
          phone: phone === undefined || phone === null ? null : String(phone),
          customerType,
        },
      });

      if (customerType === 'seller') {
        await tx.userAddress.create({
          data: {
            address: address.trim(),
            state: state.trim(),
            city: city.trim(),
            zipCode: zipCode === undefined || zipCode === null ? null : String(zipCode),
            userId: newUser.id,
          },
        });
      }

      await tx.userRole.create({
        data: {
          userId: newUser.id,
          roleId: role.role_id,
        },
      });

      await tx.loginAccount.create({
        data: {
          email,
          password: hashedPassword,
          active: true,
          createdDate,
          expiredDate,
        },
      });

      await tx.oTPVerification.delete({ where: { email } });

      return {
        status: 201,
        body: { message: 'User registered successfully' },
      };
    });
  } catch (error) {
    console.error('Signup service error:', error.code || 'UNKNOWN');
    if (error.code === 'P2002') {
      return {
        status: 200,
        body: { message: 'Email already exists', afterEmailExists: true },
      };
    }
    return {
      status: 500,
      body: { message: 'Error registering user' },
    };
  }
};

module.exports = {
  signUpService,
};
