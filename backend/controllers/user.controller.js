const Order = require("../models/Order.model");
const User = require("../models/User.model");
const CylinderTransaction = require("../models/CylinderTransaction.model");

// Dashboard data (orders + usage stats)
const getDashboard = async (req, res) => {
  try {
    const userId = req.user._id;

    const existUser = await User.findOne({ _id: userId });
    if (!existUser) {
      return res.status(400).json({ message: "User doesn't exist" });
    }

    // Fetch all orders of this user, sorted by most recent
    const allOrders = await Order.find({ consumer: userId }).sort({ createdAt: -1 });

    

    const totalCylindersOrdered = {};

    allOrders.forEach(order => {
      const fulfilledQty = order.originQuantity || {}; // Use delivered quantity
      for (const [type, qty] of fulfilledQty.entries?.() || Object.entries(fulfilledQty)) {
        totalCylindersOrdered[type] = (totalCylindersOrdered[type] || 0) + qty;
      }
    });

    // Pick the most recent 5 orders (already sorted by createdAt)
    const recentOrders = allOrders.slice(0, 5).map(order => ({
      _id: order._id,
      status: order.status,
      paymentStatus: order.paymentStatus,
      payment: order.payment,
      quantity: Object.fromEntries(order.originQuantity || {}),
      createdAt: order.createdAt,
    }));

    res.json({
      totalOrders: allOrders.length,
      totalCylindersOrdered,
      recentOrders,
      credit: existUser.credit
    });

  } catch (err) {
    res.status(500).json({ message: "Failed to fetch dashboard", error: err.message });
  }
};


// Place a new order
const placeOrder = async (req, res) => {
  try {
    const { quantity,consumerId } = req.body; // should be an object with keys like { "10": 2, "15": 3 }
    const id = consumerId || req.user._id;
    const user = await User.findById(id).populate("agency");

    if (!user || !user.agency) return res.status(404).json({ message: "User or agency not found" });

    const validTypes = user.agency.cylinderTypes.map(type => String(type));

    // Validate quantity keys
    for (let key of Object.keys(quantity)) {
      if (!validTypes.includes(key)) {
        return res.status(400).json({ message: `Invalid cylinder type: ${key}` });
      }
    }

    const order = await Order.create({
      consumer: user._id,
      agency: user.agency._id,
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

    const inventory = { filled: {}, empty: {} };

    const types = user.agency?.cylinderTypes.map(t => String(t)) || [];

    types.forEach(type => {
      inventory.filled[type] = user.inventory?.filled?.[type] || 0;
      inventory.empty[type] = user.inventory?.empty?.[type] || 0;
    });

    res.json({
      name: user.name,
      email: user.email,
      agency: user.agency?.name,
      types: types,
      price: user.cylinderPrices,
      inventory,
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
