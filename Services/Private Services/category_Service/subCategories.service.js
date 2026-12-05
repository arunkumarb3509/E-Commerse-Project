const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const validateMainCategory = async (id, sellerId) => {
  const parsedId = parseInt(id, 10);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw { status: 400, message: 'Invalid Main Category ID' };
  }

  const mainCategory = await prisma.mainCategory.findUnique({
    where: { categoryId: parsedId },
  });

  if (!mainCategory) {
    throw { status: 404, message: 'Main Category not found' };
  }

  if (mainCategory.sellerId !== sellerId) {
    throw { status: 403, message: 'Access denied. Main Category does not belong to your seller account.' };
  }

  return mainCategory;
};

const validateCategoryType = async (id) => {
  const parsedId = parseInt(id, 10);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    return null;
  }
  return await prisma.categoryType.findUnique({
    where: { categoryTypeId: parsedId },
  });
};

const saveImageToFileSystem = (image) => {
  const fileExtension = path.extname(image.originalname);
  const fileName = `${uuidv4()}${fileExtension}`;
  const directoryPath = path.join(__dirname, '../../../assets', 'SubCategoryImages');
  const filePath = path.join(directoryPath, fileName);

  if (!fs.existsSync(directoryPath)) {
    fs.mkdirSync(directoryPath, { recursive: true });
  }

  fs.writeFileSync(filePath, image.buffer);

  return {
    imageBuffer: image.buffer,
    filePath,
  };
};

const createSubCategory = async (data) => {
  const existing = await prisma.subCategory.findFirst({
    where: {
      sellerId: data.sellerId,
      categoryId: data.categoryId,
      subCategoryName: {
        equals: data.subCategoryName,
        mode: 'insensitive',
      },
    },
  });
  if (existing) {
    throw { status: 400, message: 'Subcategory already exists under this main category.' };
  }
  return await prisma.subCategory.create({ data });
};

const updateSubCategory = async (id, data, sellerId) => {
  const parsedId = parseInt(id, 10);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw { status: 400, message: 'Invalid subcategory ID' };
  }

  const existing = await prisma.subCategory.findUnique({
    where: { subCategoryId: parsedId },
  });

  if (!existing) {
    throw { status: 404, message: 'Subcategory not found' };
  }

  if (existing.sellerId !== sellerId) {
    throw { status: 403, message: 'Access denied. You do not own this subcategory.' };
  }

  if (data.categoryId !== undefined) {
    await validateMainCategory(data.categoryId, sellerId);
  }

  return await prisma.subCategory.update({
    where: { subCategoryId: parsedId },
    data,
  });
};

const findAllSubCategories = async (sellerId, { page, limit, search } = {}) => {
  const hasPagination = page !== undefined || limit !== undefined;
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
  const term = (search || '').trim();

  const where = {
    sellerId,
    ...(term
      ? {
          OR: [
            { subCategoryName: { contains: term, mode: 'insensitive' } },
            { description: { contains: term, mode: 'insensitive' } },
            { mainCategory: { categoryName: { contains: term, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const select = {
    subCategoryId: true,
    sellerId: true,
    categoryId: true,
    categoryTypeId: true,
    subCategoryName: true,
    description: true,
    images: true,
    createdAt: true,
    updatedAt: true,
    mainCategory: {
      select: {
        categoryId: true,
        categoryName: true,
      },
    },
    categoryType: {
      select: {
        categoryTypeId: true,
        typeName: true,
      },
    },
  };

  const [rows, totalRecords] = await Promise.all([
    prisma.subCategory.findMany({
      where,
      select,
      orderBy: { createdAt: 'desc' },
      ...(hasPagination ? { skip: (safePage - 1) * safeLimit, take: safeLimit } : {}),
    }),
    prisma.subCategory.count({ where }),
  ]);

  if (!hasPagination) {
    return rows;
  }

  return {
    rows,
    pagination: {
      currentPage: safePage,
      limit: safeLimit,
      totalRecords,
      totalPages: Math.max(1, Math.ceil(totalRecords / safeLimit)),
    },
  };
};

const findSubCategoryById = async (id, sellerId) => {
  const parsedId = parseInt(id, 10);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw { status: 400, message: 'Invalid subcategory ID' };
  }

  const subCategory = await prisma.subCategory.findUnique({
    where: { subCategoryId: parsedId },
    include: {
      mainCategory: true,
      categoryType: true,
    },
  });

  if (!subCategory) {
    throw { status: 404, message: 'Subcategory not found' };
  }

  if (subCategory.sellerId !== sellerId) {
    throw { status: 403, message: 'Access denied. You do not own this subcategory.' };
  }

  return {
    ...subCategory,
    images: subCategory.images ? Buffer.from(subCategory.images).toString('base64') : null,
  };
};

const deleteSubCategoryWithOwnership = async (id, sellerId) => {
  const parsedId = parseInt(id, 10);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw { status: 400, message: 'Invalid subcategory ID' };
  }

  const existing = await prisma.subCategory.findUnique({
    where: { subCategoryId: parsedId },
  });

  if (!existing) {
    throw { status: 404, message: 'Subcategory not found' };
  }

  if (existing.sellerId !== sellerId) {
    throw { status: 403, message: 'Access denied. You do not own this subcategory.' };
  }

  const linkedProducts = await prisma.product.count({
    where: { subcategoryId: parsedId },
  });

  if (linkedProducts > 0) {
    throw {
      status: 400,
      message: 'Cannot delete subcategory while products are linked to it.',
    };
  }

  return await prisma.subCategory.delete({
    where: { subCategoryId: parsedId },
  });
};

const findAllCategoryTypes = async () => {
  return await prisma.categoryType.findMany({
    select: {
      categoryTypeId: true,
      typeName: true,
    },
  });
};

module.exports = {
  validateMainCategory,
  validateCategoryType,
  saveImageToFileSystem,
  createSubCategory,
  updateSubCategory,
  findAllSubCategories,
  findSubCategoryById,
  deleteSubCategoryWithOwnership,
  findAllCategoryTypes,
};
