const mongoose = require("mongoose");
const Order = require("../models/Order.model");
const User = require("../models/User.model");
const CylinderTransaction = require("../models/CylinderTransaction.model");

// Dashboard data (orders + usage stats)
const getDashboard = async (req, res) => {
  try {
    const userId = req.user._id;

    // Fetch user with agency name
    const existUser = await User.findById(userId).populate("agency", "name");
    if (!existUser) {
      return res.status(400).json({ message: "User doesn't exist" });
    }

    // === Fetch recent 5 orders only ===
    const recentOrders = await Order.find({ consumer: userId })
      .sort({ createdAt: -1 })
      .limit(5)
      .select("status paymentStatus payment originQuantity createdAt")
      .lean();

    // === Aggregate total orders and total cylinders correctly ===
    const totalCylindersAgg = await Order.aggregate([
      { $match: { consumer: userId } },
      { $project: { cylindersArray: { $objectToArray: "$originQuantity" } } },
      { $unwind: "$cylindersArray" },
      {
        $group: {
          _id: "$cylindersArray.k",
          total: { $sum: "$cylindersArray.v" },
        },
      },
    ]);

    // Convert aggregation result to object
    const totalCylindersOrdered = {};
    totalCylindersAgg.forEach(c => {
      totalCylindersOrdered[c._id] = c.total;
    });

    const totalOrders = await Order.countDocuments({ consumer: userId });

    // === Monthly order count per year ===
    const orderStatsAgg = await Order.aggregate([
      { $match: { consumer: userId } },
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);

    const orderStats = {};
    orderStatsAgg.forEach(({ _id, count }) => {
      if (!orderStats[_id.year]) orderStats[_id.year] = Array(12).fill(0);
      orderStats[_id.year][_id.month - 1] = count;
    });

    // === Fetch drop transactions for usage calculations ===
    const transactions = await CylinderTransaction.find({
      to: userId,
      type: "drop",
    })
      .select("cylinders createdAt")
      .lean();

    const usageWeekly = {};
    const usageMonthly = {};

    transactions.forEach(txn => {
      const date = new Date(txn.createdAt);
      const year = date.getFullYear();
      const month = (date.getMonth() + 1).toString().padStart(2, "0");
      const week = getWeekOfYear(date);

      const monthKey = `${year}-${month}`;
      const weekKey = `${year}-W${week.toString().padStart(2, "0")}`;
      const totalCyl = Object.values(txn.cylinders || {}).reduce((a, b) => a + b, 0);

      usageMonthly[monthKey] = (usageMonthly[monthKey] || 0) + totalCyl;
      usageWeekly[weekKey] = (usageWeekly[weekKey] || 0) + totalCyl;
    });

    // === Daily usage for last 7 days ===
    const getDayOfWeek = date =>
      date.toLocaleDateString("en-US", { weekday: "short" });

    const today = new Date();
    const lastWeekDates = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - 6 + i);
      return d.toISOString().slice(0, 10);
    });

    const usageDailyLastWeek = {
      Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0
    };

    transactions.forEach(txn => {
      const txnDate = new Date(txn.createdAt);
      const dateKey = txnDate.toISOString().slice(0, 10);
      if (lastWeekDates.includes(dateKey)) {
        const weekday = getDayOfWeek(txnDate);
        const total = Object.values(txn.cylinders || {}).reduce((a, b) => a + b, 0);
        usageDailyLastWeek[weekday] += total;
      }
    });

    // === Respond with dashboard data ===
    res.json({
      totalOrders,
      totalCylindersOrdered,
      recentOrders,
      credit: existUser.credit,
      ordersPerMonthByYear: orderStats,
      usageMonthly,
      usageWeekly,
      usageDailyLastWeek,
      agency: existUser.agency.name,
    });

  } catch (err) {
    console.error("Dashboard fetch error:", err);
    res.status(500).json({ message: "Failed to fetch dashboard", error: err.message });
  }
};



// Helper function to get week number of year
function getWeekOfYear(date) {
  const start = new Date(date.getFullYear(), 0, 1);
  const diff = (date - start + (start.getTimezoneOffset() - date.getTimezoneOffset()) * 60 * 1000);
  const oneWeek = 604800000;
  return Math.floor(diff / oneWeek) + 1;
}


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
    const cylinderPrices = user.cylinderPrices
    let totalAmount = 0;
    for (const key in quantity) {
      if (cylinderPrices[key] !== undefined) {
          totalAmount += cylinderPrices[key]* quantity[key];
      }
      else{
          totalAmount += (key*100)* quantity[key];
      }
    }

    const order = await Order.create({
      consumer: user._id,
      agency: user.agency._id,
      quantity,
      originQuantity: quantity,
      totalAmount,
      amountRemaining: totalAmount
    });

    res.json(order);
  } catch (err) {
    res.status(500).json({ message: "Failed to place order", error: err.message });
  }
};


// Get all orders
const getOrders = async (req, res) => {
  try {
    const orders = await Order.find({ consumer: req.user._id }).sort({ createdAt: -1 }).limit(20);
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch orders", error: err.message });
  }
};

// Get profile & inventory
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate("agency");

    if (!user || !user.agency) {
      return res.status(404).json({ message: "User or agency not found" });
    }

    const normalizeInventory = (inv = {}) => {
      if (inv instanceof Map) {
        return Object.fromEntries([...inv.entries()].map(([k, v]) => [String(k), v]));
      }
      return Object.fromEntries(Object.entries(inv).map(([k, v]) => [String(k), v]));
    };

    const filled = normalizeInventory(user.inventory?.filled);
    const empty = normalizeInventory(user.inventory?.empty);

    const inventory = { filled: {}, empty: {} };

    user.agency.cylinderTypes.forEach(type => {
      const typeString = String(type);
      inventory.filled[typeString] = filled[typeString] ?? 0;
      inventory.empty[typeString] = empty[typeString] ?? 0;
    });

    res.json({
      name: user.name,
      email: user.email,
      agency: user.agency.name,
      types: user.agency.cylinderTypes,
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
