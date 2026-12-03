const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Fetch user details by user ID, including address
const getUserDetailsById = async (userId) => {
  return await prisma.userRegistration.findUnique({
    where: { id: parseInt(userId, 10) },
    include: {
      UserAddress: true,
    },
  });
};

// Update user profile & primary address
const updateSellerDetailsService = async (userId, payload) => {
  const parsedId = parseInt(userId, 10);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    return null;
  }

  const existing = await prisma.userRegistration.findUnique({
    where: { id: parsedId },
    include: { UserAddress: true },
  });

  if (!existing) {
    return null;
  }

  return await prisma.$transaction(async (tx) => {
    await tx.userRegistration.update({
      where: { id: parsedId },
      data: {
        firstName: payload.firstName !== undefined ? String(payload.firstName).trim() : existing.firstName,
        lastName: payload.lastName !== undefined ? String(payload.lastName).trim() : existing.lastName,
        phone: payload.phone !== undefined ? String(payload.phone).trim() : existing.phone,
      },
    });

    const addressPayload = {
      address: payload.address || '',
      city: payload.city || '',
      state: payload.state || '',
      zipCode: payload.zipCode ? String(payload.zipCode) : null,
    };

    if (existing.UserAddress && existing.UserAddress.length > 0) {
      await tx.userAddress.update({
        where: { id: existing.UserAddress[0].id },
        data: addressPayload,
      });
    } else if (addressPayload.address || addressPayload.city || addressPayload.state) {
      await tx.userAddress.create({
        data: {
          ...addressPayload,
          userId: parsedId,
        },
      });
    }

    return await tx.userRegistration.findUnique({
      where: { id: parsedId },
      include: { UserAddress: true },
    });
  });
};

// Safely convert BigInt to string for JSON response
const safeJsonStringify = (obj) => {
  return JSON.parse(
    JSON.stringify(obj, (key, value) =>
      typeof value === 'bigint' ? value.toString() : value
    )
  );
};

module.exports = {
  getUserDetailsById,
  updateSellerDetailsService,
  safeJsonStringify,
};
