const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const normalizeStartOfDay = (dateInput) => {
  const d = new Date(dateInput);
  d.setHours(0, 0, 0, 0);
  return d;
};

const normalizeEndOfDay = (dateInput) => {
  const d = new Date(dateInput);
  d.setHours(23, 59, 59, 999);
  return d;
};

const calculateOfferPricing = (originalPrice, discountPercentage) => {
  const price = Number(originalPrice) || 0;
  const pct = Number(discountPercentage) || 0;
  const discountAmount = Math.round(((price * pct) / 100) * 100) / 100;
  const finalPrice = Math.max(0, Math.round((price - discountAmount) * 100) / 100);
  return { discountAmount, finalPrice };
};

const isOfferCurrentlyActive = (offer, now = new Date()) => {
  if (!offer || offer.isActive === false) return false;
  if (offer.startDate && new Date(offer.startDate) > now) return false;
  if (offer.endDate && new Date(offer.endDate) < now) return false;
  return true;
};

// Non-destructive: mark expired offers inactive while preserving historical data
const deactivateExpiredOffers = async (productId = null, now = new Date()) => {
  const where = {
    isActive: true,
    endDate: { lt: now },
    ...(productId ? { productId: parseInt(productId, 10) } : {}),
  };

  return await prisma.productOffer.updateMany({
    where,
    data: {
      isActive: false,
      expiredDate: now,
      modifiedDate: now,
    },
  });
};

// Check if an active offer already exists for a product
const checkExistingActiveOffer = async (productId, now = new Date()) => {
  await deactivateExpiredOffers(productId, now);
  return await prisma.productOffer.findFirst({
    where: {
      productId: parseInt(productId, 10),
      isActive: true,
      endDate: { gte: now },
    },
    orderBy: { offerId: 'desc' },
  });
};

// Create new product offer
const createNewOffer = async (data) => {
  return await prisma.productOffer.create({ data });
};

// Get active product offer by product ID
const getOfferByProductId = async (productId) => {
  const parsedId = parseInt(productId, 10);
  const now = new Date();
  await deactivateExpiredOffers(parsedId, now);

  return await prisma.productOffer.findFirst({
    where: {
      productId: parsedId,
      isActive: true,
      endDate: { gte: now },
    },
    orderBy: { offerId: 'desc' },
  });
};

// List seller offers with pagination support
const getSellerOffersPaginated = async (sellerId, { page = 1, limit = 10, search = '', includeExpired = true } = {}) => {
  const now = new Date();
  await deactivateExpiredOffers(null, now);

  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (safePage - 1) * safeLimit;
  const term = (search || '').trim();

  const where = {
    product: { sellerId },
    ...(includeExpired ? {} : { isActive: true, endDate: { gte: now } }),
    ...(term
      ? {
          OR: [
            { offerName: { contains: term, mode: 'insensitive' } },
            { product: { productName: { contains: term, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const [offers, totalRecords] = await Promise.all([
    prisma.productOffer.findMany({
      where,
      include: {
        product: {
          select: { productId: true, productCode: true, productName: true, price: true },
        },
      },
      orderBy: { offerId: 'desc' },
      skip,
      take: safeLimit,
    }),
    prisma.productOffer.count({ where }),
  ]);

  return {
    data: offers,
    pagination: {
      currentPage: safePage,
      limit: safeLimit,
      totalRecords,
      totalPages: Math.max(1, Math.ceil(totalRecords / safeLimit)),
    },
  };
};

module.exports = {
  normalizeStartOfDay,
  normalizeEndOfDay,
  calculateOfferPricing,
  isOfferCurrentlyActive,
  deactivateExpiredOffers,
  checkExistingActiveOffer,
  createNewOffer,
  getOfferByProductId,
  getSellerOffersPaginated,
};
