const { PrismaClient } = require('@prisma/client');
const { deactivateExpiredOffers, isOfferCurrentlyActive } = require('../product_Service/productOffers.service');
const prisma = new PrismaClient();

const productInclude = {
  subcategory: true,
  mainCategory: true,
  productImages: true,
  productSizes: true,
  seoInformation: true,
  shippingInformation: true,
  categoryType: true,
  productOffers: {
    where: { isActive: true },
    orderBy: { offerId: 'desc' },
  },
};

const getOwnerWhere = ({ customerId, guestUserId }) => {
  if (customerId) {
    return { customerId: parseInt(customerId, 10) };
  }
  if (guestUserId) {
    return { guestUserId: String(guestUserId).trim(), customerId: null };
  }
  return null;
};

const addToCartService = async (productId, guestUserId, customerId = null, quantity = 1, selectedSize = null) => {
  const parsedProductId = parseInt(productId, 10);
  const parsedQty = Math.max(1, parseInt(quantity, 10) || 1);
  const normalizedSize = selectedSize ? String(selectedSize).trim() : null;

  const existingProduct = await prisma.product.findUnique({
    where: { productId: parsedProductId },
  });

  if (!existingProduct) throw { status: 404, message: 'Product not found.' };

  if (existingProduct.stockQuantity !== null && existingProduct.stockQuantity <= 0) {
    throw { status: 400, message: `${existingProduct.productName} is currently out of stock.` };
  }

  const ownerWhere = getOwnerWhere({ customerId, guestUserId });
  if (!ownerWhere) {
    throw { status: 400, message: 'Customer or guest session ID is required.' };
  }

  const existingCartItem = await prisma.addToCart.findFirst({
    where: {
      ...ownerWhere,
      productId: parsedProductId,
      ...(normalizedSize ? { selectedSize: normalizedSize } : {}),
    },
  });

  if (existingCartItem) {
    return { exists: true, cart: existingCartItem };
  }

  if (existingProduct.stockQuantity !== null && parsedQty > existingProduct.stockQuantity) {
    throw {
      status: 400,
      message: `Only ${existingProduct.stockQuantity} unit(s) available for ${existingProduct.productName}.`,
    };
  }

  const existingSavedItem = await prisma.customerSavedOrder.findFirst({
    where: { ...ownerWhere, productId: parsedProductId },
  });

  if (existingSavedItem) return { saved: true };

  const newCartItem = await prisma.addToCart.create({
    data: {
      productId: parsedProductId,
      customerId: customerId ? parseInt(customerId, 10) : null,
      guestUserId: customerId ? null : String(guestUserId).trim(),
      quantity: parsedQty,
      selectedSize: normalizedSize,
      createdAt: 'customer',
      modifiedAt: 'customer',
    },
  });

  return { added: true, cart: newCartItem };
};

const updateCartQuantityService = async (productId, quantity, guestUserId, customerId = null, selectedSize = null) => {
  const parsedProductId = parseInt(productId, 10);
  const parsedQty = parseInt(quantity, 10);

  if (!Number.isInteger(parsedProductId) || parsedProductId <= 0) {
    throw { status: 400, message: 'Valid product ID is required.' };
  }

  if (!Number.isInteger(parsedQty) || parsedQty < 1) {
    throw { status: 400, message: 'Quantity must be at least 1.' };
  }

  const ownerWhere = getOwnerWhere({ customerId, guestUserId });
  if (!ownerWhere) {
    throw { status: 400, message: 'Customer or guest session ID is required.' };
  }

  const product = await prisma.product.findUnique({
    where: { productId: parsedProductId },
    select: { productId: true, productName: true, stockQuantity: true },
  });

  if (!product) {
    throw { status: 404, message: 'Product not found.' };
  }

  if (product.stockQuantity !== null && parsedQty > product.stockQuantity) {
    throw {
      status: 400,
      message: `Only ${product.stockQuantity} unit(s) in stock for ${product.productName}.`,
      availableStock: product.stockQuantity,
    };
  }

  const item = await prisma.addToCart.findFirst({
    where: {
      ...ownerWhere,
      productId: parsedProductId,
      ...(selectedSize ? { selectedSize: String(selectedSize).trim() } : {}),
    },
  });

  if (!item) {
    throw { status: 404, message: 'Cart item not found.' };
  }

  return prisma.addToCart.update({
    where: { cartId: item.cartId },
    data: {
      quantity: parsedQty,
      modifiedDate: new Date(),
    },
  });
};

const getCartItemsByGuestUserIdService = async (guestUserId) => {
  const now = new Date();
  await deactivateExpiredOffers(null, now);
  const items = await prisma.addToCart.findMany({
    where: { guestUserId: String(guestUserId).trim(), customerId: null },
    include: { product: { include: productInclude } },
    orderBy: { createdDate: 'desc' },
  });
  return items.map((item) => ({
    ...item,
    product: item.product ? {
      ...item.product,
      productOffers: (item.product.productOffers || []).filter((o) => isOfferCurrentlyActive(o, now)),
    } : item.product,
  }));
};

const getCustomerCartItemsService = async (customerId) => {
  const now = new Date();
  await deactivateExpiredOffers(null, now);
  const parsedCustomerId = parseInt(customerId, 10);
  const items = await prisma.addToCart.findMany({
    where: { customerId: parsedCustomerId },
    include: { product: { include: productInclude } },
    orderBy: { createdDate: 'desc' },
  });
  return items.map((item) => ({
    ...item,
    product: item.product ? {
      ...item.product,
      productOffers: (item.product.productOffers || []).filter((o) => isOfferCurrentlyActive(o, now)),
    } : item.product,
  }));
};

const removeItemFromCartService = async (productId, guestUserId = null, customerId = null) => {
  const productIdInt = parseInt(productId, 10);
  const ownerWhere = getOwnerWhere({ customerId, guestUserId });
  if (!ownerWhere) {
    return { count: 0 };
  }
  return prisma.addToCart.deleteMany({
    where: { productId: productIdInt, ...ownerWhere },
  });
};

const saveItemForLaterService = async (productId, guestUserId, customerId = null) => {
  const parsedProductId = parseInt(productId, 10);

  const productExists = await prisma.product.findUnique({
    where: { productId: parsedProductId },
  });

  if (!productExists) throw { status: 404, message: 'Product not found.' };

  const ownerWhere = getOwnerWhere({ customerId, guestUserId });
  if (!ownerWhere) throw { status: 400, message: 'Session identifier is required.' };

  const alreadySaved = await prisma.customerSavedOrder.findFirst({
    where: { productId: parsedProductId, ...ownerWhere },
  });

  if (alreadySaved) throw { status: 409, message: 'Product already saved.' };

  await prisma.customerSavedOrder.create({
    data: {
      product: { connect: { productId: parsedProductId } },
      customerId: customerId ? parseInt(customerId, 10) : null,
      guestUserId: customerId ? null : String(guestUserId).trim(),
    },
  });

  await prisma.addToCart.deleteMany({
    where: { productId: parsedProductId, ...ownerWhere },
  });

  return true;
};

const moveToCartService = async (productId, guestUserId, customerId = null) => {
  const parsedProductId = parseInt(productId, 10);
  const ownerWhere = getOwnerWhere({ customerId, guestUserId });
  if (!ownerWhere) throw { status: 400, message: 'Session identifier is required.' };

  const existingCartItem = await prisma.addToCart.findFirst({
    where: { productId: parsedProductId, ...ownerWhere },
  });

  if (existingCartItem) return { alreadyInCart: true };

  const existingSavedItem = await prisma.customerSavedOrder.findFirst({
    where: { productId: parsedProductId, ...ownerWhere },
  });

  if (!existingSavedItem) throw { status: 404, message: 'Product not in saved items.' };

  await prisma.addToCart.create({
    data: {
      productId: parsedProductId,
      customerId: customerId ? parseInt(customerId, 10) : null,
      guestUserId: customerId ? null : String(guestUserId).trim(),
      quantity: 1,
      createdDate: new Date(),
      modifiedDate: new Date(),
      createdAt: 'customer',
      modifiedAt: 'customer',
    },
  });

  await prisma.customerSavedOrder.deleteMany({
    where: { productId: parsedProductId, ...ownerWhere },
  });

  return true;
};

const getSavedItemsService = async (guestUserId, customerId = null) => {
  const ownerWhere = getOwnerWhere({ customerId, guestUserId });
  if (!ownerWhere) return [];

  return prisma.customerSavedOrder.findMany({
    where: ownerWhere,
    include: { product: { include: productInclude } },
    orderBy: { createdDate: 'desc' },
  });
};

const removeSavedItemService = async (productId, guestUserId = null, customerId = null) => {
  const productIdInt = parseInt(productId, 10);
  const ownerWhere = getOwnerWhere({ customerId, guestUserId });
  if (!ownerWhere) return { count: 0 };

  return prisma.customerSavedOrder.deleteMany({
    where: { productId: productIdInt, ...ownerWhere },
  });
};

/**
 * Merge guest cart items & saved items into authenticated customer account inside a Prisma transaction.
 * Merges duplicate (productId, selectedSize) rows by summing quantities (capped at available stock)
 * and clears guest ownership so the guest cart is emptied cleanly.
 */
const mergeGuestCartToCustomerTx = async (tx, rawGuestUserId, customerId) => {
  const guestUserId = typeof rawGuestUserId === 'string' ? rawGuestUserId.trim() : '';
  if (!guestUserId || !Number.isInteger(customerId) || customerId <= 0) {
    return { mergedCount: 0 };
  }

  const guestItems = await tx.addToCart.findMany({
    where: { guestUserId },
    include: { product: { select: { stockQuantity: true } } },
  });

  let mergedCount = 0;

  for (const guestItem of guestItems) {
    const existingCustomerItem = await tx.addToCart.findFirst({
      where: {
        customerId,
        productId: guestItem.productId,
        selectedSize: guestItem.selectedSize || null,
      },
    });

    const maxStock = guestItem.product?.stockQuantity;
    const guestQty = Math.max(1, Number(guestItem.quantity) || 1);

    if (existingCustomerItem) {
      let mergedQty = (Number(existingCustomerItem.quantity) || 1) + guestQty;
      if (maxStock !== null && maxStock !== undefined && maxStock > 0) {
        mergedQty = Math.min(mergedQty, maxStock);
      }
      await tx.addToCart.update({
        where: { cartId: existingCustomerItem.cartId },
        data: { quantity: mergedQty, modifiedDate: new Date() },
      });
      await tx.addToCart.delete({ where: { cartId: guestItem.cartId } });
    } else {
      let cappedQty = guestQty;
      if (maxStock !== null && maxStock !== undefined && maxStock > 0) {
        cappedQty = Math.min(cappedQty, maxStock);
      }
      await tx.addToCart.update({
        where: { cartId: guestItem.cartId },
        data: {
          customerId,
          guestUserId: null,
          quantity: cappedQty,
          modifiedDate: new Date(),
        },
      });
    }
    mergedCount++;
  }

  // Merge saved items cleanly without duplicating products already saved by customer
  const guestSaved = await tx.customerSavedOrder.findMany({
    where: { guestUserId },
  });

  for (const saved of guestSaved) {
    const existsForCustomer = await tx.customerSavedOrder.findFirst({
      where: { customerId, productId: saved.productId },
    });
    if (existsForCustomer) {
      await tx.customerSavedOrder.delete({ where: { savedOrderId: saved.savedOrderId } });
    } else {
      await tx.customerSavedOrder.update({
        where: { savedOrderId: saved.savedOrderId },
        data: { customerId, guestUserId: null },
      });
    }
  }

  return { mergedCount };
};

module.exports = {
  addToCartService,
  updateCartQuantityService,
  getCartItemsByGuestUserIdService,
  removeItemFromCartService,
  saveItemForLaterService,
  moveToCartService,
  getSavedItemsService,
  removeSavedItemService,
  getCustomerCartItemsService,
  mergeGuestCartToCustomerTx,
};
