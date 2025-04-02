const User = require("../models/User.model");
const Order = require("../models/Order.model");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

// Login Delivery Agent

const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role, agency: user.agency },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};


exports.loginDeliveryAgent = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });

    if (!user || user.role !== "delivery_agent") {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = generateToken(user);

    res.cookie("token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });
  
    res.json({ message: "Login successful", token, user });
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
};

// Get Profile
exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

// Get Assigned Orders
exports.getAssignedOrders = async (req, res) => {
  try {
    const orders = await Order.find({ deliveryAgent: req.user.id, status: { $in: ["assigned", "pickedup"] } })
      .populate("consumer", "name address")
      .populate("agency", "name");

    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

// Update Order Status
exports.updateOrderStatus = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { status } = req.body;

    const validStatuses = ["pickedup", "delivered"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid status update" });
    }

    const order = await Order.findById(orderId);
    if (!order || order.deliveryAgent.toString() !== req.user.id) {
      return res.status(404).json({ message: "Order not found or unauthorized" });
    }

    order.status = status;
    await order.save();

    res.json({ message: "Order status updated", order });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

// Get Delivery History
exports.getDeliveryHistory = async (req, res) => {
  try {
    const history = await Order.find({ deliveryAgent: req.user.id, status: "delivered" })
      .populate("consumer", "name address")
      .populate("agency", "name");

    res.json(history);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};


