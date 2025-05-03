const Order = require("../models/Order.model");
const User = require("../models/User.model");
const CylinderTransaction = require("../models/CylinderTransaction.model");

// Dashboard data (orders + usage stats)
const getDashboard = async (req, res) => {
  try {
    const userId = req.user._id;

    const totalOrders = await Order.find({ consumer: userId });
    const usageStats = totalOrders.reduce((acc, order) => acc + order.quantity, 0);

    res.json({
      totalOrders: totalOrders.length,
      totalCylindersOrdered: usageStats,
      recentOrders: totalOrders.slice(-5),
    });
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch dashboard", error: err.message });
  }
};

// Place a new order
const placeOrder = async (req, res) => {
  try {
    const { quantity } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) return res.status(404).json({ message: "User not found" });

    const order = await Order.create({
      consumer: user._id,
      agency: user.agency,
      quantity,
      originQuantity: quantity,
    });

    res.json(order);
  } catch (err) {
    res.status(500).json({ message: "Failed to place order", error: err.message });
  }
};

// Get all orders
const getOrders = async (req, res) => {
  try {
    const orders = await Order.find({ consumer: req.user._id }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch orders", error: err.message });
  }
};

// Get profile & inventory
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate("agency");

    // Calculate user inventory from transactions
    const transactions = await CylinderTransaction.find({ consumer: user._id });
    const currentInventory = transactions.reduce((acc, tx) => acc + tx.quantity, 0);

    res.json({
      name: user.name,
      email: user.email,
      agency: user.agency?.name,
      currentInventory,
    });
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch profile", error: err.message });
  }
};

module.exports = {
  getDashboard,
  placeOrder,
  getOrders,
  getProfile,
};
