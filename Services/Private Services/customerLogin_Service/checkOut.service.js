const Razorpay = require("razorpay");
const crypto = require("crypto");
require("dotenv").config();

const { PrismaClient } = require("@prisma/client");
const {
  deactivateExpiredOffers,
  isOfferCurrentlyActive,
  calculateOfferPricing,
} = require("../product_Service/productOffers.service");

const prisma = new PrismaClient();

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const validateCustomerId = (customerId) => {
  const parsedId = parseInt(customerId, 10);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw { status: 400, message: "Invalid customer ID." };
  }
  return parsedId;
};

/**
 * Compute authoritative cart items, active offer discounts, totalAmount & validate stock.
 * Can run inside a Prisma transaction (`tx`) or top-level `prisma`.
 */
const getCustomerCartDetails = async (customerId, client = prisma) => {
  const now = new Date();
  await deactivateExpiredOffers(null, now);

  const cartItems = await client.addToCart.findMany({
    where: { customerId },
    include: {
      product: {
        include: {
          productOffers: {
            where: { isActive: true },
            orderBy: { offerId: "desc" },
          },
          productSizes: true,
        },
      },
    },
    orderBy: { cartId: "asc" },
  });

  if (!cartItems.length) {
    throw { status: 400, message: "Your cart is empty." };
  }

  const items = [];
  let totalAmount = 0;
  let totalDiscount = 0;

  for (const item of cartItems) {
    const product = item.product;

    if (!product || product.isPublished === false) {
      throw {
        status: 404,
        message: `${product?.productName || "A selected product"} is no longer available.`,
      };
    }

    const quantity = Math.max(1, parseInt(item.quantity, 10) || 1);
    const availableStock = Number(product.stockQuantity ?? 0);

    if (product.availability === "Out of Stock" || availableStock <= 0) {
      throw {
        status: 400,
        message: `${product.productName} is currently Out of Stock.`,
      };
    }

    if (quantity > availableStock) {
      throw {
        status: 400,
        message: `Insufficient stock for ${product.productName}. Only ${availableStock} left.`,
      };
    }

    if (item.selectedSize && Array.isArray(product.productSizes) && product.productSizes.length > 0) {
      const sizeRecord = product.productSizes.find(
        (s) => String(s.sizeId).toLowerCase() === String(item.selectedSize).toLowerCase()
      );
      if (sizeRecord && Number(sizeRecord.stockQuantity ?? 0) < quantity) {
        throw {
          status: 400,
          message: `Insufficient stock for ${product.productName} (Size ${item.selectedSize}). Only ${sizeRecord.stockQuantity || 0} left.`,
        };
      }
    }

    const activeOffer = (product.productOffers || []).find((offer) =>
      isOfferCurrentlyActive(offer, now)
    );

    const originalPrice = Number(product.price || 0);
    let finalPrice = originalPrice;
    if (activeOffer) {
      if (Number.isFinite(Number(activeOffer.discountPercentage)) && Number(activeOffer.discountPercentage) > 0) {
        finalPrice = calculateOfferPricing(originalPrice, activeOffer.discountPercentage).finalPrice;
      } else if (Number.isFinite(Number(activeOffer.discountPrice))) {
        finalPrice = Number(activeOffer.discountPrice);
      }
    }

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
      cartId: item.cartId,
      productId: product.productId,
      productName: product.productName,
      sellerId: product.sellerId,
      quantity,
      selectedSize: item.selectedSize || null,
      price: originalPrice,
      discountPrice: finalPrice,
    });

    totalAmount += finalPrice * quantity;
    totalDiscount += Math.max(0, originalPrice - finalPrice) * quantity;
  }

  return {
    items,
    totalAmount: Number(totalAmount.toFixed(2)),
    totalDiscount: Number(totalDiscount.toFixed(2)),
  };
};

// 1. Create Razorpay Order
const createOrderSession = async (payload) => {
  const customerId = validateCustomerId(payload.customerId);

  const customer = await prisma.userRegistration.findUnique({
    where: { id: customerId },
  });

  if (!customer) {
    throw { status: 404, message: "Customer not found." };
  }

  const { items, totalAmount, totalDiscount } = await getCustomerCartDetails(customerId);

  if (totalAmount <= 0) {
    throw { status: 400, message: "Invalid order amount." };
  }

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
    totalDiscount,
  };
};

// 2. Verify Razorpay Signature
const verifyRazorpaySignature = ({
  razorpay_order_id,
  razorpay_payment_id,
  razorpay_signature,
}) => {
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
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

  return crypto.timingSafeEqual(generatedBuffer, receivedBuffer);
};

const saveCustomerAddress = async (tx, customerId, address, paymentMethod) => {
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

/**
 * Atomic transactional order confirmation with stock deduction & duplicate protection.
 */
const createFinalOrder = async (
  tx,
  customerId,
  address,
  paymentMethod,
  paymentStatus,
  paymentMeta = {}
) => {
  if (paymentMeta.razorpayOrderId) {
    const existingOrder = await tx.order.findUnique({
      where: { razorpayOrderId: paymentMeta.razorpayOrderId },
      include: {
        address: true,
        items: { include: { product: true } },
      },
    });
    if (existingOrder) {
      return {
        order: existingOrder,
        paymentStatus: existingOrder.paymentStatus,
        alreadyProcessed: true,
      };
    }
  }

  const { items, totalAmount, totalDiscount } = await getCustomerCartDetails(customerId, tx);

  // Atomically decrement stock inside transaction (prevents overselling on concurrent checkouts)
  for (const item of items) {
    const updatedProduct = await tx.product.updateMany({
      where: {
        productId: item.productId,
        stockQuantity: { gte: item.quantity },
      },
      data: {
        stockQuantity: { decrement: item.quantity },
      },
    });

    if (updatedProduct.count !== 1) {
      throw {
        status: 400,
        message: `Insufficient stock for ${item.productName}. Another order may have purchased the remaining units.`,
      };
    }

    const afterProduct = await tx.product.findUnique({
      where: { productId: item.productId },
      select: { stockQuantity: true },
    });

    if (afterProduct && afterProduct.stockQuantity <= 0) {
      await tx.product.update({
        where: { productId: item.productId },
        data: { availability: "Out of Stock", stockQuantity: 0 },
      });
    }

    if (item.selectedSize) {
      const updatedSize = await tx.productSize.updateMany({
        where: {
          productId: item.productId,
          sizeId: item.selectedSize,
          stockQuantity: { gte: item.quantity },
        },
        data: {
          stockQuantity: { decrement: item.quantity },
        },
      });
      if (updatedSize.count !== 1) {
        throw {
          status: 400,
          message: `Insufficient stock for ${item.productName} (Size ${item.selectedSize}).`,
        };
      }
    }
  }

  const savedAddress = await saveCustomerAddress(tx, customerId, address, paymentMethod);

  const order = await tx.order.create({
    data: {
      customerId,
      addressId: savedAddress.customerAddressId,
      totalAmount,
      discountAmount: totalDiscount,
      paymentMethod,
      paymentStatus,
      orderStatus: "PLACED",
      razorpayOrderId: paymentMeta.razorpayOrderId || null,
      razorpayPaymentId: paymentMeta.razorpayPaymentId || null,
      stockDeducted: true,
      stockRestored: false,
      items: {
        create: items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          price: item.price,
          discountPrice: item.discountPrice,
          selectedSize: item.selectedSize,
          itemStatus: "PLACED",
        })),
      },
    },
    include: {
      address: true,
      items: {
        include: { product: true },
      },
    },
  });

  // Clear ONLY purchased items for this customer
  const purchasedCartIds = items.map((i) => i.cartId).filter(Boolean);
  if (purchasedCartIds.length > 0) {
    await tx.addToCart.deleteMany({
      where: {
        customerId,
        cartId: { in: purchasedCartIds },
      },
    });
  }

  return {
    order,
    paymentStatus,
  };
};

// 3. Place Order After Razorpay Payment
const placeOrderFromSession = async (customerId, paymentInfo, address) => {
  const parsedCustomerId = validateCustomerId(customerId);

  // Idempotency shortcut before hitting Razorpay API if order already recorded
  if (paymentInfo?.razorpay_order_id) {
    const existing = await prisma.order.findUnique({
      where: { razorpayOrderId: paymentInfo.razorpay_order_id },
      include: { address: true, items: { include: { product: true } } },
    });
    if (existing) {
      return {
        order: existing,
        paymentStatus: existing.paymentStatus,
        alreadyProcessed: true,
      };
    }
  }

  const isValidSignature = verifyRazorpaySignature(paymentInfo);
  if (!isValidSignature) {
    throw { status: 400, message: "Invalid Razorpay payment signature." };
  }

  const razorpayOrder = await razorpay.orders.fetch(paymentInfo.razorpay_order_id);
  if (razorpayOrder.status !== "paid") {
    throw { status: 400, message: "Razorpay order has not been paid." };
  }
  if (razorpayOrder.currency !== "INR") {
    throw { status: 400, message: "Invalid payment currency." };
  }

  const { totalAmount } = await getCustomerCartDetails(parsedCustomerId);
  const expectedAmount = Math.round(totalAmount * 100);

  if (Number(razorpayOrder.amount) !== expectedAmount) {
    throw { status: 400, message: "Order amount does not match the current cart amount (offers or prices may have changed)." };
  }

  return prisma.$transaction(async (tx) => {
    return createFinalOrder(tx, parsedCustomerId, address, "ONLINE", "PAID", {
      razorpayOrderId: paymentInfo.razorpay_order_id,
      razorpayPaymentId: paymentInfo.razorpay_payment_id,
    });
  });
};

// 4. Finalize Cash on Delivery
const finalizeCOD = async (customerId, address) => {
  const parsedCustomerId = validateCustomerId(customerId);

  return prisma.$transaction(async (tx) => {
    return createFinalOrder(tx, parsedCustomerId, address, "COD", "PENDING");
  });
};

// 5. Cancel Customer Order with Idempotent Stock Restoration
const cancelCustomerOrder = async (orderId, customerId) => {
  const parsedOrderId = parseInt(orderId, 10);
  const parsedCustomerId = validateCustomerId(customerId);

  if (!Number.isInteger(parsedOrderId) || parsedOrderId <= 0) {
    throw { status: 400, message: "Invalid order ID." };
  }

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { orderId: parsedOrderId, customerId: parsedCustomerId },
      include: { items: true },
    });

    if (!order) {
      throw { status: 404, message: "Order not found." };
    }

    if (order.orderStatus === "CANCELLED" || order.orderStatus === "REFUNDED") {
      return { order, alreadyCancelled: true };
    }

    if (order.orderStatus === "DELIVERED" || order.orderStatus === "SHIPPED") {
      throw { status: 400, message: `Cannot cancel order in ${order.orderStatus} status.` };
    }

    const guarded = await tx.order.updateMany({
      where: { orderId: parsedOrderId, customerId: parsedCustomerId, stockRestored: false },
      data: {
        orderStatus: "CANCELLED",
        paymentStatus: order.paymentStatus === "PAID" ? "REFUND_PENDING" : "CANCELLED",
        stockRestored: true,
      },
    });

    if (guarded.count === 1 && order.stockDeducted) {
      for (const item of order.items) {
        await tx.product.update({
          where: { productId: item.productId },
          data: {
            stockQuantity: { increment: item.quantity },
          },
        });
        const prod = await tx.product.findUnique({
          where: { productId: item.productId },
          select: { availability: true, stockQuantity: true },
        });
        if (prod && prod.stockQuantity > 0 && prod.availability === "Out of Stock") {
          await tx.product.update({
            where: { productId: item.productId },
            data: { availability: "In Stock" },
          });
        }
        if (item.selectedSize) {
          await tx.productSize.updateMany({
            where: { productId: item.productId, sizeId: item.selectedSize },
            data: { stockQuantity: { increment: item.quantity } },
          });
        }
      }
      await tx.orderItem.updateMany({
        where: { orderId: parsedOrderId },
        data: { itemStatus: "CANCELLED" },
      });
    }

    const updatedOrder = await tx.order.findUnique({
      where: { orderId: parsedOrderId },
      include: { address: true, items: { include: { product: true } } },
    });

    return { order: updatedOrder };
  });
};

// 6. Get All Orders By Customer (with Pagination Support)
const getOrdersByCustomer = async (customerId, { page, limit, status, search } = {}) => {
  const parsedCustomerId = validateCustomerId(customerId);
  const where = {
    customerId: parsedCustomerId,
    ...(status ? { orderStatus: status } : {}),
    ...(search && /^\d+$/.test(String(search).trim())
      ? { orderId: parseInt(String(search).trim(), 10) }
      : {}),
  };

  const hasPagination = page !== undefined || limit !== undefined;
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));

  const [orders, totalRecords] = await Promise.all([
    prisma.order.findMany({
      where,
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
      orderBy: { createdAt: "desc" },
      ...(hasPagination ? { skip: (safePage - 1) * safeLimit, take: safeLimit } : {}),
    }),
    prisma.order.count({ where }),
  ]);

  if (!hasPagination) {
    return orders;
  }

  return {
    data: orders,
    pagination: {
      currentPage: safePage,
      limit: safeLimit,
      totalRecords,
      totalPages: Math.max(1, Math.ceil(totalRecords / safeLimit)),
    },
  };
};

// 7. Get Single Order Details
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
            include: { productImages: true },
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

module.exports = {
  createOrderSession,
  verifyRazorpaySignature,
  placeOrderFromSession,
  finalizeCOD,
  cancelCustomerOrder,
  getOrdersByCustomer,
  getOrderById,
};
