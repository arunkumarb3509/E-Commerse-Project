const orderService = require("../../../Services/Private Services/customerLogin_Service/checkOut.service");

const createSession = async (req, res) => {
  try {
    const customerId = req.userId;

    const result = await orderService.createOrderSession({
      customerId,
    });

    return res.status(201).json({
      success: true,
      message: "Razorpay order created successfully",
      razorpayOrder: result.razorpayOrder,
      amount: result.amount,
      currency: result.currency,
      razorpayKeyId: result.keyId,
      items: result.items,
      totalAmount: result.totalAmount,
      totalDiscount: result.totalDiscount,
    });
  } catch (err) {
    console.error("Create Order Session Error:", err);

    return res.status(err.status || 500).json({
      success: false,
      message: err.message || "Internal server error",
    });
  }
};

const verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      address,
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res
        .status(400)
        .json({ success: false, message: "Missing verification params" });
    }

    const valid = orderService.verifyRazorpaySignature({
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    });
    if (!valid) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid signature" });
    }

    const result = await orderService.placeOrderFromSession(
      req.userId,
      {
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
      },
      address
    );

    return res.status(200).json({
      success: true,
      message: result.alreadyProcessed
        ? "Payment already verified for this order"
        : "Payment verified and order created",
      orderId: result.order.orderId,
      paymentStatus: result.paymentStatus,
      alreadyProcessed: Boolean(result.alreadyProcessed),
    });
  } catch (err) {
    console.error("Verify payment error:", err);
    res
      .status(err.status || 500)
      .json({ success: false, message: err.message || "Verification failed" });
  }
};

const finalizeCOD = async (req, res) => {
  try {
    const customerId = req.userId;
    const { address } = req.body;

    const result = await orderService.finalizeCOD(customerId, address);

    return res.status(201).json({
      success: true,
      message: "COD order placed successfully",
      orderId: result.order.orderId,
      paymentStatus: result.paymentStatus,
    });
  } catch (err) {
    console.error("COD Error:", err);

    return res.status(err.status || 500).json({
      success: false,
      message: err.message || "COD finalize failed",
    });
  }
};

const cancelOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    const result = await orderService.cancelCustomerOrder(orderId, req.userId);
    return res.status(200).json({
      success: true,
      message: result.alreadyCancelled ? "Order was already cancelled." : "Order cancelled and stock restored.",
      order: result.order,
    });
  } catch (err) {
    console.error("Cancel Order Error:", err);
    return res.status(err.status || 500).json({
      success: false,
      message: err.message || "Failed to cancel order.",
    });
  }
};

const getOrdersByCustomer = async (req, res) => {
  try {
    const requestedCustomerId = parseInt(req.params.customerId, 10);
    if (Number.isInteger(requestedCustomerId) && requestedCustomerId !== req.userId) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    const result = await orderService.getOrdersByCustomer(req.userId, {
      page: req.query.page,
      limit: req.query.limit,
      status: req.query.status,
      search: req.query.search,
    });

    if (result && result.pagination) {
      return res.json({
        success: true,
        data: result.data,
        orders: result.data,
        pagination: result.pagination,
      });
    }

    res.json({ success: true, data: result || [], orders: result || [] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// Get single order
const getOrderById = async (req, res) => {
  try {
    const { orderId } = req.params;
    const order = await orderService.getOrderById(orderId, req.userId);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    res.json({ success: true, data: order, order });
  } catch (err) {
    console.error(err);
    res.status(err.status || 500).json({ success: false, message: err.message });
  }
};

module.exports = {
  createSession,
  verifyPayment,
  finalizeCOD,
  cancelOrder,
  getOrdersByCustomer,
  getOrderById,
};
