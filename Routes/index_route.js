const { Router } = require('express');
const multer = require('multer');

const emailController = require('../Controllers/Public Controllers/signUp_Controller/checkEmailExists');
const signUpSentOTPController = require('../Controllers/Public Controllers/signUp_Controller/signUpSendOTP');
const signUpController = require('../Controllers/Public Controllers/signUp_Controller/finalSignUp');
const SignUpverifyOtpController = require('../Controllers/Public Controllers/signUp_Controller/SignUpVerifyOTP');
const getOtpDetailsController = require('../Controllers/Public Controllers/signUp_Controller/getOTPDetails');
const tokenController = require('../Controllers/Public Controllers/signIn_Controller/verifyToken');
const SignInSendOtpController = require('../Controllers/Public Controllers/signIn_Controller/SignInSendOTP');
const signInVerifyOTPController = require('../Controllers/Public Controllers/signIn_Controller/signInVerifyOTP');
const resendOtpController = require('../Controllers/Public Controllers/signIn_Controller/signInResendOTP');
const forgotOTPController = require('../Controllers/Public Controllers/forgotPassword_Controller/forgotPasswordSendOTP');
const forgotVerifyOtpController = require('../Controllers/Public Controllers/forgotPassword_Controller/forgotPasswordVerifyOTP');
const forgotPasswordController = require('../Controllers/Public Controllers/forgotPassword_Controller/forgotPassword');
const businessProfileController = require('../Controllers/Private Controllers/businessProfile_Controller/businessProfile');
const mainCategoryController = require('../Controllers/Private Controllers/category_Controller/mainCategories');
const subCategoryController = require('../Controllers/Private Controllers/category_Controller/subCategories');
const productController = require('../Controllers/Private Controllers/product_Controller/products');
const uploadProductImageController = require('../Controllers/Private Controllers/product_Controller/uploadProductImages');
const uploadMiddleware = require('../Controllers/Private Controllers/product_Controller/uploadMiddleware');
const productOfferController = require('../Controllers/Private Controllers/product_Controller/productOffers');
const addToProductController = require('../Controllers/Private Controllers/addToCart_Controller/addToCart');
const loggedInCustomerController = require('../Controllers/Private Controllers/customerLogin_Controller/loggedCustomerProduct');
const submitCustomerOrderController = require('../Controllers/Private Controllers/customerLogin_Controller/customerOrder');
const checkoutController = require('../Controllers/Private Controllers/customerLogin_Controller/checkOut_controller');

const { verifyToken, optionalAuth, requireSeller, requireCustomer } = tokenController;

const storage = multer.memoryStorage();
const upload = multer({ storage });

const router = Router();

// ========== Public Auth Routes ==========
router.post('/emailExists', emailController.emailExists);
router.post('/signUpSentOTP', signUpSentOTPController.signUpSentOTP);
router.post('/verifyOTP', SignUpverifyOtpController.SignUpverifyOTP);
router.post('/signup', signUpController.signUp);
router.post('/SignInSendOtp', SignInSendOtpController.signInSendOtp);
router.post('/signInVerifyOTP', signInVerifyOTPController.signInVerifyOTP);
router.post('/forgotSendOtp', forgotOTPController.forgotsendOTP);
router.post('/forgotVerifyOTP', forgotVerifyOtpController.forgotVerifyOTP);
router.post('/forgotPassword', forgotPasswordController.forgotPassword);
router.get('/getOTPDetails/:email', getOtpDetailsController.getOTPDetails);
router.post('/signUpResendOtp', resendOtpController.signUpResendOtp);
router.post('/signInResendOtp', resendOtpController.signInResendOtp);
router.post('/forgotPasswordResendOTP', resendOtpController.forgotPasswordResendOtp);
router.post('/verify-otp', verifyToken);

// ========== Public Storefront Routes (Multi-Seller Catalog) ==========
router.get('/getAllProductDetails', productController.getAllProductDetails);
router.get('/storefront/:sellerId', productController.getPublicStorefront);
router.get('/productDetails/:productCode', productController.getProductByProductCode);
router.get('/products/categoryType/:categoryTypeId', productController.getProductsByCategoryType);
router.get('/getCategoryTypes', subCategoryController.getCategoryTypes);
router.get('/getMainCategoryBySubCategory', mainCategoryController.getMainCategoryBySubCategory);

// ========== Authenticated Profile Routes (Customer & Seller own profile only) ==========
router.get('/loggedInUserDetails/:userId', verifyToken, loggedInCustomerController.loggedInUserDetails);
router.put('/updateProfile/:userId', verifyToken, loggedInCustomerController.updateSellerDetails);

// ========== Private Seller Routes (Strict Multi-Seller Isolation) ==========
// 1. Business Profile & Dashboard
router.post('/business-profile', verifyToken, requireSeller, businessProfileController.businessProfile);
router.get('/business-profile', verifyToken, requireSeller, businessProfileController.getBusinessProfile);
router.get('/seller/dashboard', verifyToken, requireSeller, productController.getSellerDashboard);
router.get('/seller/orders', verifyToken, requireSeller, productController.getSellerOrders);
router.put('/seller/orders/:orderId/status', verifyToken, requireSeller, productController.updateSellerOrderStatus);

// 2. Main Categories (Seller-owned)
router.post('/mainCategories', verifyToken, requireSeller, mainCategoryController.mainCategories);
router.get('/getMainCategories', verifyToken, requireSeller, mainCategoryController.getMainCategories);
router.get('/getMainCategoryById/:id', verifyToken, requireSeller, mainCategoryController.getMainCategoryWithDetails);
router.get('/getMainCategoryBasedSubCategory/:id', verifyToken, requireSeller, mainCategoryController.getMainCategoryWithDetails);
router.put('/updateMainCategory/:id', verifyToken, requireSeller, mainCategoryController.updateMainCategoryById);
router.delete('/deleteMainCategory/:id', verifyToken, requireSeller, mainCategoryController.deleteMainCategory);

// 3. Sub Categories (Seller-owned)
router.post('/subCategories', verifyToken, requireSeller, upload.single('Image'), subCategoryController.subCategories);
router.get('/getSubcategories', verifyToken, requireSeller, subCategoryController.getSubcategories);
router.get('/getSubCategoryById/:id', verifyToken, requireSeller, subCategoryController.getSubcategoriesById);
router.put('/updateSubCategory/:id', verifyToken, requireSeller, subCategoryController.updateSubCategoryById);
router.delete('/deleteSubCategory/:id', verifyToken, requireSeller, subCategoryController.deleteSubCategoryById);

// 4. Seller Products, Images & Offers (Seller-owned)
router.post('/product', verifyToken, requireSeller, productController.createProduct);
router.get('/seller/products', verifyToken, requireSeller, productController.getSellerProducts);
router.get('/getProductById/:id', verifyToken, requireSeller, productController.getProductById);
router.patch('/updateProductById/:id', verifyToken, requireSeller, productController.updateProduct);
router.put('/updateProductById/:id', verifyToken, requireSeller, productController.updateProduct);
router.delete('/deleteProductById/:id', verifyToken, requireSeller, productController.deleteProduct);
router.post('/uploadProductImage', verifyToken, requireSeller, uploadMiddleware, uploadProductImageController.uploadProductImage);
router.get('/getProductImageById/:id', verifyToken, requireSeller, uploadProductImageController.getProductImageById);
router.post('/products/addOffers', verifyToken, requireSeller, productOfferController.createProductOffer);
router.get('/products/getProductOffers/:productId', verifyToken, requireSeller, productOfferController.getProductOfferByProductId);
router.get('/seller/offers', verifyToken, requireSeller, productOfferController.getSellerOffers);

// ========== Cart Routes (Guest session cart + authenticated customer cart) ==========
router.post('/addToCart', optionalAuth, addToProductController.addToCart);
router.put('/cart/updateQuantity', optionalAuth, addToProductController.updateCartQuantity);
router.post('/cart/migrate', verifyToken, requireCustomer, addToProductController.migrateGuestCart);
router.get('/cart/:guestUserId', optionalAuth, addToProductController.getCartItemsByCustomer);
router.delete('/removeItemFromCart/:productId', optionalAuth, addToProductController.removeItemFromCart);
router.post('/cart/saveForLater', optionalAuth, addToProductController.saveItemForLater);
router.get('/saved-items/:guestUserId', optionalAuth, addToProductController.getSavedItems);
router.post('/cart/moveToCart', optionalAuth, addToProductController.moveToCart);
router.delete('/removeSavedItemFromCart/:productId', optionalAuth, addToProductController.removeSavedItemFromCart);
router.get('/products/getProductByCustomer/:customerId', verifyToken, requireCustomer, addToProductController.customerProduct);

// ========== Customer Checkout & Orders (Customer-only) ==========
router.post('/submitCustomerOrder', verifyToken, requireCustomer, submitCustomerOrderController.submitOrder);
router.post('/create-session', verifyToken, requireCustomer, checkoutController.createSession);
router.post('/verify-payment', verifyToken, requireCustomer, checkoutController.verifyPayment);
router.post('/finalize-cod', verifyToken, requireCustomer, checkoutController.finalizeCOD);
router.get('/customer/:customerId', verifyToken, requireCustomer, checkoutController.getOrdersByCustomer);
router.get('/orders/:orderId', verifyToken, requireCustomer, checkoutController.getOrderById);
router.put('/orders/:orderId/cancel', verifyToken, requireCustomer, checkoutController.cancelOrder);

module.exports = router;
