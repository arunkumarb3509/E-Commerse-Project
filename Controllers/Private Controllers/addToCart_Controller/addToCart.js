const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const {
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
} = require('../../../Services/Private Services/addToCart_Service/addToCart.service');

const resolveCustomerId = (req) => (req.customerType === 'customer' && req.userId ? req.userId : null);

const addToCart = async (req, res) => {
  try {
    const customerId = resolveCustomerId(req);
    const { productId, guestUserId, quantity, selectedSize } = req.body;

    if (!productId || (!customerId && !guestUserId)) {
      return res.status(400).json({ message: 'Product ID and session identifier are required.' });
    }

    const result = await addToCartService(productId, guestUserId, customerId, quantity, selectedSize);

    if (result.exists) return res.status(200).json({ message: 'Product already in cart.', itemAlreadyExist: true });
    if (result.saved) return res.status(200).json({ message: 'Product already saved.', itemAlreadySaved: true });

    res.status(201).json({ message: 'Product added to cart.', cart: result.cart, itemAddedSuccess: true });
  } catch (error) {
    res.status(error.status || 500).json({ message: error.message || 'Internal server error.' });
  }
};

const updateCartQuantity = async (req, res) => {
  try {
    const customerId = resolveCustomerId(req);
    const { productId, quantity, guestUserId, selectedSize } = req.body;

    const updated = await updateCartQuantityService(productId, quantity, guestUserId, customerId, selectedSize);
    res.status(200).json({ success: true, message: 'Cart quantity updated.', cart: updated });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message || 'Internal server error.' });
  }
};

const migrateGuestCart = async (req, res) => {
  try {
    const guestUserId = req.body?.guestUserId || '';
    if (!guestUserId) {
      return res.status(200).json({ success: true, mergedCount: 0 });
    }

    const result = await prisma.$transaction(async (tx) => {
      return mergeGuestCartToCustomerTx(tx, guestUserId, req.userId);
    });

    res.status(200).json({ success: true, ...result });
  } catch (error) {
    console.error('Guest cart migration error:', error);
    res.status(500).json({ success: false, message: 'Failed to migrate guest cart.' });
  }
};

const getCartItemsByCustomer = async (req, res) => {
  try {
    const customerId = resolveCustomerId(req);
    const { guestUserId } = req.params;

    const cartItems = customerId
      ? await getCustomerCartItemsService(customerId)
      : guestUserId
        ? await getCartItemsByGuestUserIdService(guestUserId)
        : [];

    res.status(200).json({ cartItems });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error.' });
  }
};

const removeItemFromCart = async (req, res) => {
  try {
    const customerId = resolveCustomerId(req);
    const guestUserId = req.query.guestUserId || req.body?.guestUserId || null;
    const { productId } = req.params;

    const result = await removeItemFromCartService(productId, guestUserId, customerId);

    if (result.count === 0) return res.status(404).json({ message: 'Product not found in cart' });
    res.status(200).json({ message: 'Item removed from cart successfully', itemRemovedSuccess: true });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' });
  }
};

const saveItemForLater = async (req, res) => {
  try {
    const customerId = resolveCustomerId(req);
    const { productId, guestUserId } = req.body;
    if (!productId || (!customerId && !guestUserId)) {
      return res.status(400).json({ message: 'Product ID and session ID are required.' });
    }

    await saveItemForLaterService(productId, guestUserId, customerId);
    res.status(200).json({ message: 'Item saved for later', savedSuccess: true });
  } catch (error) {
    res.status(error.status || 500).json({ message: error.message || 'Internal server error' });
  }
};

const moveToCart = async (req, res) => {
  try {
    const customerId = resolveCustomerId(req);
    const { productId, guestUserId } = req.body;
    if (!productId || (!customerId && !guestUserId)) {
      return res.status(400).json({ message: 'Product ID and session ID are required.' });
    }

    const result = await moveToCartService(productId, guestUserId, customerId);
    if (result?.alreadyInCart) return res.status(200).json({ message: 'Product already in cart.', alreadyInCart: true });

    res.status(200).json({ message: 'Moved to cart.', moveToCartSuccess: true });
  } catch (error) {
    res.status(error.status || 500).json({ message: error.message || 'Internal server error' });
  }
};

const getSavedItems = async (req, res) => {
  try {
    const customerId = resolveCustomerId(req);
    const { guestUserId } = req.params;

    const savedItems = await getSavedItemsService(guestUserId, customerId);
    res.status(200).json({ savedItems });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' });
  }
};

const removeSavedItemFromCart = async (req, res) => {
  try {
    const customerId = resolveCustomerId(req);
    const guestUserId = req.query.guestUserId || req.body?.guestUserId || null;
    const { productId } = req.params;

    const result = await removeSavedItemService(productId, guestUserId, customerId);

    if (result.count === 0) return res.status(404).json({ message: 'Product not found in saved items' });
    res.status(200).json({ message: 'Item removed from saved items successfully', itemRemovedSuccess: true });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' });
  }
};

const customerProduct = async (req, res) => {
  try {
    const requestedCustomerId = parseInt(req.params.customerId, 10);
    if (!Number.isInteger(requestedCustomerId) || requestedCustomerId <= 0) {
      return res.status(400).json({ message: 'Valid customer ID is required.' });
    }
    if (requestedCustomerId !== req.userId) {
      return res.status(403).json({ message: 'Access denied. Cannot view another customer\'s cart.' });
    }

    const items = await getCustomerCartItemsService(req.userId);
    res.status(200).json({
      getAddToCartItem: items,
      message: 'Successfully retrieved all products for the customer.',
      getAllProduct: true,
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error.' });
  }
};

module.exports = {
  addToCart,
  updateCartQuantity,
  migrateGuestCart,
  getCartItemsByCustomer,
  removeItemFromCart,
  saveItemForLater,
  moveToCart,
  getSavedItems,
  removeSavedItemFromCart,
  customerProduct,
};
