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
      sessionId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      address,
    } = req.body;
    console.log(req.body);

    if (
      !sessionId ||
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res
        .status(400)
        .json({ success: false, message: "Missing verification params" });
    }

    const valid = orderService.verifyRazorpaySignature({
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    });
    if (!valid)
      return res
        .status(400)
        .json({ success: false, message: "Invalid signature" });

    const result = await orderService.placeOrderFromSession(
      req.userId,
      {
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
      },
      address,
    );

    return res.status(200).json({
      success: true,
      message: "Payment verified and order created",
      orderId: result.order.orderId,
      paymentStatus: result.paymentStatus,
    });
  } catch (err) {
    console.error(err);
    res
      .status(err.status || 500)
      .json({ success: false, message: err.message || "Verification failed" });
  }
};

const finalizeCOD = async (req, res) => {
  try {
    const customerId = req.userId;
    const { address } = req.body;

    const result = await orderService.finalizeCOD(
      customerId,
      address
    );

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

const getOrdersByCustomer = async (req, res) => {
  try {
    const requestedCustomerId = parseInt(req.params.customerId, 10);
    if (Number.isInteger(requestedCustomerId) && requestedCustomerId !== req.userId) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    const orders = await orderService.getOrdersByCustomer(req.userId);

    res.json({ success: true, data: orders || [], orders: orders || [] });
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
  getOrdersByCustomer,
  getOrderById,
};
