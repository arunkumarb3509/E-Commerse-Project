const {
  createProductService,
  getAllProductsService,
  getPublicStorefrontService,
  getSellerProductsService,
  getProductByIdService,
  getProductByCodeService,
  updateProductService,
  deleteProductService,
  getProductsByCategoryTypeService,
  getSellerDashboardService,
  getSellerOrdersService,
  updateSellerOrderStatusService,
} = require('../../../Services/Private Services/product_Service/products.service');

const createProduct = async (req, res) => {
  try {
    const result = await createProductService(req.body, req.userId);
    res.status(201).json({ message: 'Product added successfully', ...result });
  } catch (error) {
    console.error('Error adding product:', error);
    res.status(error.status || 500).json({ error: error.message || 'An error occurred', message: error.message || 'An error occurred', ...error });
  }
};

// Public storefront endpoint: returns published products across sellers (or filtered by ?sellerId=)
const getAllProductDetails = async (req, res) => {
  try {
    const sellerId = req.query.sellerId || null;
    const products = await getAllProductsService(sellerId);
    res.status(200).json(products);
  } catch (error) {
    console.error('Error retrieving products:', error);
    res.status(500).json({ error: 'An error occurred while retrieving products.', noProductData: true });
  }
};

const getPublicStorefront = async (req, res) => {
  try {
    const storefront = await getPublicStorefrontService(req.params.sellerId);
    res.status(200).json({ success: true, ...storefront });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message || 'Failed to load storefront.' });
  }
};

// Private seller management endpoint: returns only authenticated seller's products
const getSellerProducts = async (req, res) => {
  try {
    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const result = await getSellerProductsService(req.userId, {
      page: req.query.page,
      limit: req.query.limit,
      search: req.query.search,
    });
    if (hasPagination) {
      return res.status(200).json({ success: true, ...result });
    }
    res.status(200).json(result);
  } catch (error) {
    console.error('Error retrieving seller products:', error);
    res.status(500).json({ error: 'An error occurred while retrieving products.' });
  }
};

// Private seller single-product lookup with ownership enforcement
const getProductById = async (req, res) => {
  try {
    const product = await getProductByIdService(req.params.id, req.userId);
    res.status(200).json(product);
  } catch (error) {
    console.error('Error retrieving product:', error);
    res.status(error.status || 500).json({ message: error.message || 'An error occurred while retrieving the product.' });
  }
};

// Public storefront product details by product code
const getProductByProductCode = async (req, res) => {
  try {
    const product = await getProductByCodeService(req.params.productCode);
    if (!product) return res.status(404).json({ message: 'Product code not found', noProductData: true });
    res.status(200).json(product);
  } catch (error) {
    console.error('Error retrieving product:', error);
    res.status(500).json({ error: 'An error occurred while retrieving the product.' });
  }
};

const updateProduct = async (req, res) => {
  try {
    const result = await updateProductService(req.params.id, req.body, req.userId);
    res.status(200).json({ message: 'Product updated successfully', ...result });
  } catch (error) {
    console.error('Error updating product:', error);
    res.status(error.status || 500).json({ error: error.message || 'An error occurred while updating the product.', message: error.message || 'An error occurred while updating the product.' });
  }
};

const deleteProduct = async (req, res) => {
  try {
    const result = await deleteProductService(req.params.id, req.userId);
    res.status(200).json({ message: 'Product deleted successfully', ...result });
  } catch (error) {
    console.error('Error deleting product:', error);
    res.status(error.status || 500).json({ message: error.message || 'An error occurred while deleting the product.' });
  }
};

const getProductsByCategoryType = async (req, res) => {
  try {
    const categoryTypeId = parseInt(req.params.categoryTypeId, 10);
    if (isNaN(categoryTypeId)) return res.status(400).json({ message: 'Invalid categoryTypeId', invalidId: true });

    const products = await getProductsByCategoryTypeService(categoryTypeId);
    res.status(200).json(products);
  } catch (error) {
    console.error('Error fetching products by category type:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const getSellerDashboard = async (req, res) => {
  try {
    const stats = await getSellerDashboardService(req.userId);
    res.status(200).json({ success: true, data: stats });
  } catch (error) {
    console.error('Error fetching seller dashboard:', error);
    res.status(500).json({ success: false, message: 'Failed to load seller dashboard data.' });
  }
};

const getSellerOrders = async (req, res) => {
  try {
    const result = await getSellerOrdersService(req.userId, {
      page: req.query.page,
      limit: req.query.limit,
      status: req.query.status,
      search: req.query.search,
    });
    res.status(200).json({ success: true, data: result.data, pagination: result.pagination });
  } catch (error) {
    console.error('Error fetching seller orders:', error);
    res.status(500).json({ success: false, message: 'Failed to load seller orders.' });
  }
};

const updateSellerOrderStatus = async (req, res) => {
  try {
    const result = await updateSellerOrderStatusService(req.params.orderId, req.userId, req.body?.status);
    res.status(200).json({ success: true, message: 'Order status updated.', ...result });
  } catch (error) {
    console.error('Error updating seller order status:', error);
    res.status(error.status || 500).json({ success: false, message: error.message || 'Failed to update order status.' });
  }
};

module.exports = {
  createProduct,
  getAllProductDetails,
  getPublicStorefront,
  getSellerProducts,
  getProductById,
  getProductByProductCode,
  updateProduct,
  deleteProduct,
  getProductsByCategoryType,
  getSellerDashboard,
  getSellerOrders,
  updateSellerOrderStatus,
};
