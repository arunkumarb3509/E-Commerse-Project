const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const service = require('../../../Services/Private Services/product_Service/productOffers.service');

const createProductOffer = async (req, res) => {
  try {
    const sellerId = req.userId;
    const {
      product_id,
      offer_name,
      description,
      discount_percentage,
      start_date,
      end_date,
    } = req.body;

    const parsedProductId = parseInt(product_id, 10);
    const parsedPercentage = Number(discount_percentage);

    if (
      !Number.isInteger(parsedProductId) || parsedProductId <= 0 ||
      !offer_name || offer_name.trim() === '' ||
      !Number.isFinite(parsedPercentage) || parsedPercentage < 1 || parsedPercentage > 100 ||
      !start_date ||
      !end_date
    ) {
      return res.status(400).json({
        message: 'Required fields are missing or invalid (percentage must be 1–100).',
        errorType: 'validationError',
      });
    }

    const normalizedStart = service.normalizeStartOfDay(start_date);
    const normalizedEnd = service.normalizeEndOfDay(end_date);
    const todayStart = service.normalizeStartOfDay(new Date());

    if (isNaN(normalizedStart.getTime()) || isNaN(normalizedEnd.getTime())) {
      return res.status(400).json({ message: 'Invalid offer start or end date.', errorType: 'validationError' });
    }

    if (normalizedEnd < normalizedStart) {
      return res.status(400).json({ message: 'End date cannot be earlier than start date.', errorType: 'validationError' });
    }

    if (normalizedEnd < todayStart) {
      return res.status(400).json({ message: 'Offer end date cannot be in the past.', errorType: 'validationError' });
    }

    const product = await prisma.product.findUnique({
      where: { productId: parsedProductId },
      select: { productId: true, sellerId: true, price: true },
    });

    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    if (product.sellerId !== sellerId) {
      return res.status(403).json({ message: 'Access denied. You do not own this product.' });
    }

    const now = new Date();
    const existingOffer = await service.checkExistingActiveOffer(parsedProductId, now);
    if (existingOffer) {
      return res.status(400).json({
        message: 'An active product offer already exists for this product.',
        errorType: 'productExists',
      });
    }

    // Backend is source of truth for discount amount & final selling price
    const { discountAmount, finalPrice } = service.calculateOfferPricing(product.price, parsedPercentage);

    const newOffer = await service.createNewOffer({
      productId: parsedProductId,
      offerName: offer_name.trim(),
      description: (description || '').trim(),
      discountPercentage: Math.round(parsedPercentage),
      discountAmount,
      discountPrice: finalPrice,
      startDate: normalizedStart,
      endDate: normalizedEnd,
      expiredDate: normalizedEnd,
      isActive: true,
      createdBy: String(sellerId),
      modifiedBy: String(sellerId),
    });

    res.status(201).json({
      message: 'Product offer created successfully.',
      addProductOffers: newOffer,
      pricing: {
        originalPrice: Number(product.price),
        discountPercentage: Math.round(parsedPercentage),
        discountAmount,
        finalPrice,
      },
    });
  } catch (error) {
    console.error('Error creating product offer:', error);
    res.status(500).json({ message: 'Failed to create product offer.', errorType: 'serverError' });
  }
};

const getProductOfferByProductId = async (req, res) => {
  try {
    const parsedProductId = parseInt(req.params.productId, 10);

    if (!Number.isInteger(parsedProductId) || parsedProductId <= 0) {
      return res.status(400).json({ message: 'Valid Product ID is required.' });
    }

    const product = await prisma.product.findUnique({
      where: { productId: parsedProductId },
      select: { productId: true, sellerId: true },
    });

    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    if (product.sellerId !== req.userId) {
      return res.status(403).json({ message: 'Access denied. You do not own this product.' });
    }

    const productOffer = await service.getOfferByProductId(parsedProductId);

    if (!productOffer) {
      return res.status(404).json({ message: 'No active product offer for this product.' });
    }

    res.status(200).json({
      message: 'Product offer retrieved successfully.',
      productOffer,
    });
  } catch (error) {
    console.error('Error fetching product offer:', error);
    res.status(500).json({ message: 'Failed to retrieve product offer. Please try again.' });
  }
};

const getSellerOffers = async (req, res) => {
  try {
    const result = await service.getSellerOffersPaginated(req.userId, {
      page: req.query.page,
      limit: req.query.limit,
      search: req.query.search,
      includeExpired: req.query.includeExpired !== 'false',
    });
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    console.error('Error fetching seller offers:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve offers.' });
  }
};

module.exports = {
  createProductOffer,
  getProductOfferByProductId,
  getSellerOffers,
};
