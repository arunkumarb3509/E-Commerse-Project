
const Razorpay = require("razorpay");
const crypto = require("crypto");
require("dotenv").config();

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// --------------------------------------------------
// Helper: Validate customer ID
// --------------------------------------------------

const validateCustomerId = (customerId) => {
  const parsedId = parseInt(customerId, 10);

  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw { status: 400, message: "Invalid customer ID." };
  }

  return parsedId;
};

// --------------------------------------------------
// Helper: Get customer's cart and calculate amount
// --------------------------------------------------

const getCustomerCartDetails = async (customerId) => {
  const cartItems = await prisma.addToCart.findMany({
    where: {
      customerId,
    },
    include: {
      product: {
        include: {
          productOffers: true,
        },
      },
    },
  });

  if (!cartItems.length) {
    throw { status: 400, message: "Your cart is empty." };
  }

  const items = [];
  let totalAmount = 0;

  for (const item of cartItems) {
    const product = item.product;

    if (!product) {
      throw {
        status: 404,
        message: `Product ${item.productId} not found.`,
      };
    }

    if (
      product.availability === false ||
      (product.stockQuantity !== null &&
        product.stockQuantity <= 0)
    ) {
      throw {
        status: 400,
        message: `${product.productName} is currently unavailable.`,
      };
    }

    // Your current add_to_cart table does not have quantity.
    // Therefore, each cart item is treated as quantity 1.
    const quantity = 1;

    const now = new Date();

    const activeOffer = (product.productOffers || []).find(
      (offer) =>
        (!offer.startDate || new Date(offer.startDate) <= now) &&
        (!offer.endDate || new Date(offer.endDate) >= now) &&
        (!offer.expiredDate || new Date(offer.expiredDate) >= now)
    );

    const originalPrice = Number(product.price || 0);

    const finalPrice = activeOffer
      ? Number(activeOffer.discountPrice || originalPrice)
      : originalPrice;

    if (
      !Number.isFinite(originalPrice) ||
      !Number.isFinite(finalPrice) ||
      originalPrice < 0 ||
      finalPrice < 0
    ) {
      throw {
        status: 400,
        message: `Invalid price for ${product.productName}.`,
      };
    }

    items.push({
      productId: product.productId,
      productName: product.productName,
      quantity,
      price: originalPrice,
      discountPrice: finalPrice,
    });

    totalAmount += finalPrice * quantity;
  }

  return {
    items,
    totalAmount: Number(totalAmount.toFixed(2)),
  };
};

// --------------------------------------------------
// 1. Create Razorpay Order
// --------------------------------------------------

const createOrderSession = async (payload) => {
  const customerId = validateCustomerId(payload.customerId);

  // Validate customer
  const customer = await prisma.userRegistration.findUnique({
    where: {
      id: customerId,
    },
  });

  if (!customer) {
    throw { status: 404, message: "Customer not found." };
  }

  // Get cart items from database
  const { items, totalAmount } =
    await getCustomerCartDetails(customerId);

  if (totalAmount <= 0) {
    throw { status: 400, message: "Invalid order amount." };
  }

  // Create Razorpay order
  const razorpayOrder = await razorpay.orders.create({
    amount: Math.round(totalAmount * 100),
    currency: "INR",
    receipt: `customer_${customerId}_${Date.now()}`,
  });

  return {
    razorpayOrder,
    amount: razorpayOrder.amount,
    currency: razorpayOrder.currency,
    keyId: process.env.RAZORPAY_KEY_ID,
    items,
    totalAmount,
  };
};

// --------------------------------------------------
// 2. Verify Razorpay Signature
// --------------------------------------------------

const verifyRazorpaySignature = ({
  razorpay_order_id,
  razorpay_payment_id,
  razorpay_signature,
}) => {
  if (
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    return false;
  }

  const generatedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  const generatedBuffer = Buffer.from(generatedSignature);
  const receivedBuffer = Buffer.from(razorpay_signature);

  if (generatedBuffer.length !== receivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(
    generatedBuffer,
    receivedBuffer
  );
};

// --------------------------------------------------
// Helper: Save Customer Address
// --------------------------------------------------

const saveCustomerAddress = async (
  tx,
  customerId,
  address,
  paymentMethod
) => {
  if (
    !address ||
    !address.address ||
    !address.city ||
    !address.state ||
    !address.zipCode ||
    !address.phone
  ) {
    throw {
      status: 400,
      message: "Complete delivery address is required.",
    };
  }

  return tx.customerAddress.create({
    data: {
      customerId,
      address: address.address,
      city: address.city,
      state: address.state,
      zipCode: String(address.zipCode),
      phone: String(address.phone),
      paymentMethod,
    },
  });
};

// --------------------------------------------------
// Helper: Create Final Order
// --------------------------------------------------

const createFinalOrder = async (
  tx,
  customerId,
  address,
  paymentMethod,
  paymentStatus
) => {
  const { items, totalAmount } =
    await getCustomerCartDetails(customerId);

  const savedAddress = await saveCustomerAddress(
    tx,
    customerId,
    address,
    paymentMethod
  );

  const order = await tx.order.create({
    data: {
      customerId,
      addressId: savedAddress.customerAddressId,
      totalAmount,

      items: {
        create: items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          price: item.price,
          discountPrice: item.discountPrice,
        })),
      },
    },
    include: {
      address: true,
      items: {
        include: {
          product: true,
        },
      },
    },
  });

  // Clear customer cart after successful order creation
  await tx.addToCart.deleteMany({
    where: {
      customerId,
    },
  });

  return {
    order,
    paymentStatus,
  };
};

// --------------------------------------------------
// 3. Place Order After Razorpay Payment
// --------------------------------------------------

const placeOrderFromSession = async (
  customerId,
  paymentInfo,
  address
) => {
  const parsedCustomerId = validateCustomerId(customerId);

  const isValidSignature = verifyRazorpaySignature(paymentInfo);

  if (!isValidSignature) {
    throw {
      status: 400,
      message: "Invalid Razorpay payment signature.",
    };
  }

  // Fetch actual Razorpay order from Razorpay server
  const razorpayOrder = await razorpay.orders.fetch(
    paymentInfo.razorpay_order_id
  );

  if (razorpayOrder.status !== "paid") {
    throw {
      status: 400,
      message: "Razorpay order has not been paid.",
    };
  }

  if (razorpayOrder.currency !== "INR") {
    throw {
      status: 400,
      message: "Invalid payment currency.",
    };
  }

  // Recalculate amount from database cart
  const { totalAmount } =
    await getCustomerCartDetails(parsedCustomerId);

  const expectedAmount = Math.round(totalAmount * 100);

  if (Number(razorpayOrder.amount) !== expectedAmount) {
    throw {
      status: 400,
      message: "Order amount does not match the cart amount.",
    };
  }

  return prisma.$transaction(async (tx) => {
    return createFinalOrder(
      tx,
      parsedCustomerId,
      address,
      "ONLINE",
      "PAID"
    );
  });
};

// --------------------------------------------------
// 4. Finalize Cash on Delivery
// --------------------------------------------------

const finalizeCOD = async (customerId, address) => {
  const parsedCustomerId = validateCustomerId(customerId);

  return prisma.$transaction(async (tx) => {
    return createFinalOrder(
      tx,
      parsedCustomerId,
      address,
      "COD",
      "PENDING"
    );
  });
};

// --------------------------------------------------
// 5. Get All Orders By Customer
// --------------------------------------------------

const getOrdersByCustomer = async (customerId) => {
  const parsedCustomerId = validateCustomerId(customerId);

  return prisma.order.findMany({
    where: {
      customerId: parsedCustomerId,
    },
    include: {
      address: true,
      items: {
        include: {
          product: {
            include: {
              productImages: true,
              productOffers: true,
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });
};

// --------------------------------------------------
// 6. Get Single Order Details
// --------------------------------------------------

const getOrderById = async (orderId, customerId) => {
  const parsedOrderId = parseInt(orderId, 10);
  const parsedCustomerId = validateCustomerId(customerId);

  if (!Number.isInteger(parsedOrderId) || parsedOrderId <= 0) {
    throw { status: 400, message: "Invalid order ID." };
  }

  const order = await prisma.order.findFirst({
    where: {
      orderId: parsedOrderId,
      customerId: parsedCustomerId,
    },
    include: {
      address: true,
      items: {
        include: {
          product: {
            include: {
              productImages: true,
            },
          },
        },
      },
    },
  });

  if (!order) {
    throw { status: 404, message: "Order not found." };
  }

  return order;
};

// --------------------------------------------------
// Exports
// --------------------------------------------------

module.exports = {
  createOrderSession,
  verifyRazorpaySignature,
  placeOrderFromSession,
  finalizeCOD,
  getOrdersByCustomer,
  getOrderById,
};
