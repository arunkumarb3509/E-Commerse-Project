const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const findAllMainCategories = async (sellerId, limit = 10, offset = 0) => {
  const where = { sellerId };
  const [categories, total] = await Promise.all([
    prisma.mainCategory.findMany({
      where,
      skip: offset,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.mainCategory.count({ where }),
  ]);

  return { categories, total };
};

const findMainCategoryByIdWithDetails = async (id, sellerId) => {
  const parsedId = parseInt(id, 10);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw { status: 400, message: 'Invalid main category ID' };
  }

  const mainCategory = await prisma.mainCategory.findUnique({
    where: { categoryId: parsedId },
    include: {
      subCategories: {
        where: { sellerId },
        include: {
          categoryType: true,
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!mainCategory) {
    throw { status: 404, message: 'Main category not found' };
  }

  if (mainCategory.sellerId !== sellerId) {
    throw { status: 403, message: 'Access denied. You do not own this main category.' };
  }

  return mainCategory;
};

const findMainCategoryByNameForSeller = async (name, sellerId) => {
  return await prisma.mainCategory.findFirst({
    where: {
      sellerId,
      categoryName: {
        equals: name.trim(),
        mode: 'insensitive',
      },
    },
  });
};

const createMainCategory = async (name, description, sellerId) => {
  return await prisma.mainCategory.create({
    data: {
      sellerId,
      categoryName: name.trim(),
      description: description || null,
    },
  });
};

const updateMainCategoryById = async (id, name, description, sellerId) => {
  const parsedId = parseInt(id, 10);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw { status: 400, message: 'Invalid main category ID' };
  }

  const existing = await prisma.mainCategory.findUnique({
    where: { categoryId: parsedId },
  });

  if (!existing) {
    throw { status: 404, message: 'Main category not found' };
  }

  if (existing.sellerId !== sellerId) {
    throw { status: 403, message: 'Access denied. You do not own this main category.' };
  }

  const trimmedName = typeof name === 'string' ? name.trim() : existing.categoryName;
  if (!trimmedName) {
    throw { status: 400, message: 'Main category name is required' };
  }

  const duplicate = await prisma.mainCategory.findFirst({
    where: {
      sellerId,
      categoryName: { equals: trimmedName, mode: 'insensitive' },
      NOT: { categoryId: parsedId },
    },
  });

  if (duplicate) {
    throw { status: 400, message: 'You already have a main category with this name' };
  }

  return await prisma.mainCategory.update({
    where: { categoryId: parsedId },
    data: {
      categoryName: trimmedName,
      description: description !== undefined ? description : existing.description,
    },
  });
};

const deleteMainCategoryWithOwnership = async (id, sellerId) => {
  const parsedId = parseInt(id, 10);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw { status: 400, message: 'Invalid main category ID' };
  }

  const existing = await prisma.mainCategory.findUnique({
    where: { categoryId: parsedId },
  });

  if (!existing) {
    throw { status: 404, message: 'Main category not found' };
  }

  if (existing.sellerId !== sellerId) {
    throw { status: 403, message: 'Access denied. You do not own this main category.' };
  }

  const linkedProducts = await prisma.product.count({
    where: { categoryId: parsedId },
  });

  if (linkedProducts > 0) {
    throw {
      status: 400,
      message: 'Cannot delete main category while products are linked to it. Delete or reassign those products first.',
    };
  }

  return await prisma.$transaction(async (tx) => {
    await tx.subCategory.deleteMany({
      where: { categoryId: parsedId, sellerId },
    });

    return await tx.mainCategory.delete({
      where: { categoryId: parsedId },
    });
  });
};

// Public storefront navigation helper (no private seller fields exposed)
const findPublicMainCategoryBySubCategory = async () => {
  const subCategories = await prisma.subCategory.findMany({
    select: {
      subCategoryId: true,
      subCategoryName: true,
      mainCategory: {
        select: {
          categoryId: true,
          categoryName: true,
        },
      },
    },
    orderBy: { subCategoryName: 'asc' },
  });

  return subCategories.map((s) => ({
    mainCategoryId: s.mainCategory?.categoryId,
    mainCategoryName: s.mainCategory?.categoryName,
    subCategoryId: s.subCategoryId,
    subCategoryName: s.subCategoryName,
  }));
};

module.exports = {
  findAllMainCategories,
  findMainCategoryByIdWithDetails,
  findMainCategoryByNameForSeller,
  createMainCategory,
  updateMainCategoryById,
  deleteMainCategoryWithOwnership,
  findPublicMainCategoryBySubCategory,
};
