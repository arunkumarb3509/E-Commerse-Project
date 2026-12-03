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
      discount_price,
      start_date,
      end_date,
    } = req.body;

    const parsedProductId = parseInt(product_id, 10);

    if (
      !Number.isInteger(parsedProductId) || parsedProductId <= 0 ||
      !offer_name || offer_name.trim() === '' ||
      !description || description.trim() === '' ||
      !start_date ||
      !end_date
    ) {
      return res.status(400).json({ message: 'Required fields are missing or invalid.', errorType: 'validationError' });
    }

    const product = await prisma.product.findUnique({
      where: { productId: parsedProductId },
      select: { productId: true, sellerId: true },
    });

    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    if (product.sellerId !== sellerId) {
      return res.status(403).json({ message: 'Access denied. You do not own this product.' });
    }

    const today = new Date();

    // 1. Delete expired offers for this specific product
    await service.deleteExpiredOffers(parsedProductId, today);

    // 2. Check if an active offer already exists
    const existingOffer = await service.checkExistingActiveOffer(parsedProductId, today);
    if (existingOffer) {
      return res.status(400).json({ message: 'A product offer already exists for this product.', errorType: 'productExists' });
    }

    // 3. Create a new offer
    const newOffer = await service.createNewOffer({
      productId: parsedProductId,
      offerName: offer_name.trim(),
      description: description.trim(),
      discountPercentage: parseInt(discount_percentage, 10),
      discountPrice: parseInt(discount_price, 10),
      startDate: new Date(start_date),
      endDate: new Date(end_date),
      createdBy: String(sellerId),
      modifiedBy: String(sellerId),
    });

    res.status(201).json({ message: 'Product offer created successfully.', addProductOffers: newOffer });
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
      return res.status(404).json({ message: 'No product offer for this product.' });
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

module.exports = {
  createProductOffer,
  getProductOfferByProductId,
};
