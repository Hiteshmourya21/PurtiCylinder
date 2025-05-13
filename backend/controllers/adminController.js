
const Order = require("../models/Order.model");
const User = require("../models/User.model");
const Agency = require("../models/Agency.model");
const Factory = require("../models/FactoryMovement.model");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
require("dotenv").config();


function initializeInventory(cylinderTypes) {
  const inventory = {};
  cylinderTypes.forEach(type => {
    inventory[type] = 0;
  });
  return inventory;
}

// @desc Get Admin Dashboard Overview
// @route GET /api/admin/dashboard
const getDashboard = async (req, res) => {
  try {
    const agencyId = req.user.agency;

    const totalOrders = await Order.countDocuments({ agency: agencyId });
    const pendingOrders = await Order.countDocuments({ agency: agencyId, status: "pending" });
    const completedOrders = await Order.countDocuments({ agency: agencyId, status: "delivered" });

    res.json({ inventory:req.user.inventory, totalOrders, pendingOrders, completedOrders });
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
};



// @desc Get all users (delivery agents & consumers)
// @route GET /api/admin/users
const getUsers = async (req, res) => {
  try {
    const agencyId = req.user.agency;
    const users = await User.find({ agency: agencyId }).select("-password");
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
};

// @desc Get all orders
// @route GET /api/admin/orders
const getOrders = async (req, res) => {
  try {
    const agencyId = req.user.agency;
    const orders = await Order.find({ agency: agencyId }).populate("consumer deliveryAgent agency", "name email phone address");
    
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
};

// @desc Assign a delivery agent to an order
// @route PATCH /api/admin/orders/assign
const assignDeliveryAgent = async (req, res) => {
  try {
    const { orderId, deliveryAgentId } = req.body;

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    order.deliveryAgent = deliveryAgentId;
    order.status = "assigned";
    await order.save();

    res.json({ message: "Delivery agent assigned", order });
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
};

// @desc Update cylinder price for a consumer
// @route PATCH /api/admin/pricing
const updateCylinderPrice = async (req, res) => {
  try {
    const { consumerId, price } = req.body;

    const user = await User.findById(consumerId);
    if (!user || user.role !== "consumer") {
      return res.status(404).json({ message: "Consumer not found" });
    }

    user.cylinderPrice = price;
    await user.save();

    res.json({ message: "Cylinder price updated", user });
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
};

// @desc Get delivery agent report
// @route GET /api/admin/reports/delivery
const getDeliveryReport = async (req, res) => {
  try {
    const agencyId = req.user.agency;
    const reports = await User.find({ agency: agencyId }).populate("deliveryAgent", "name email");
    res.json(reports);
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
};

// @desc Get consumer usage report
// @route GET /api/admin/reports/consumer
const getConsumerUsageReport = async (req, res) => {
  try {
    const agencyId = req.user.agency;
    const consumerUsage = await Order.aggregate([
      { $match: { agency: agencyId, status: "delivered" } },
      { $group: { _id: "$consumer", totalOrders: { $sum: 1 }, totalCylinders: { $sum: "$quantity" } } },
      { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "consumer" } },
      { $unwind: "$consumer" },
      { $project: { _id: 0, consumer: { name: 1, email: 1 }, totalOrders: 1, totalCylinders: 1 } }
    ]);

    res.json(consumerUsage);
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
};

const registerUser = async (req, res) => {
  try {
    const { name, email, password, phone, role, address } = req.body;
    const agencyId = req.user.agency; // Get admin's agency
    console.log(req.body);
    // Validate role: only consumer or delivery_agent allowed
    if (!["consumer", "delivery_agent"].includes(role)) {
      return res.status(400).json({ message: "Invalid role. Must be 'consumer' or 'delivery_agent'." });
    }

    // Check if user already exists
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: "User with this email already exists" });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    const agency = await Agency.findById(agencyId);
        if (!agency) {
          return res.status(404).json({ message: "Agency not found" });
        }
    
    const filled = initializeInventory(agency.cylinderTypes);
    const empty = initializeInventory(agency.cylinderTypes);

    // Prepare user data; add address only if role is consumer
    const userData = {
      name,
      email,
      password: hashedPassword,
      phone,
      role,
      agency: agencyId,
      inventory: {
        filled,
        empty,
        lastUpdated: new Date()
      },
    };

    if (role === "consumer" && address) {
      userData.address = address;
    }
    
    // Create the new user
    const user = await User.create(userData);

    res.status(201).json({ message: `${role} registered successfully`, user });
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
};

const updateInventory = async (req, res) => {
  try {
    const { status, quantities,orderedAt } = req.body;
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Create factory movement
    const factoryMovement = new Factory({
      agency: user.agency,
      status,
      quantities,
      orderedAt:  orderedAt||new Date(),
    });

    // Update inventory
    const type = status === "Filled Cylinder" ? "filled" : "empty";
    Object.keys(quantities).forEach((key) => {
      const qty = quantities[key];
      if (type === "filled") {
        const current = user.inventory.filled.get(key) || 0;
        user.inventory.filled.set(key, current + qty);
      } else {
        const current = user.inventory.empty.get(key) || 0;
        user.inventory.empty.set(key, current - qty);
      }
    });

    // Let Mongoose know nested fields were modified
    user.markModified('inventory.filled');
    user.markModified('inventory.empty');
    
    await user.save();
    await factoryMovement.save();

    res.json({ message: "Inventory updated", factoryMovement });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error", error });
  }
};


const getInventoryHistory = async (req, res) => {
  try {
    const user = req.user;
    const page = parseInt(req.query.page) || 1
    const limit = parseInt(req.query.limit) || 15
    const skip = (page - 1) * limit

    const total = await Factory.countDocuments({ agency: user.agency });

    const factoryMovements = await Factory.find({ agency: user.agency }).sort({ orderedAt: -1 }).skip(skip).limit(limit);
    res.json({
      orders:factoryMovements, 
      total,
      page,
      totalPages: Math.ceil(total / limit)});
  }
  catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
}

const setOrderStatus = async (req, res) => {
  try {
    const { orderId, status } = req.body;
    console.log(req.body);
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }
    
    if(status === "complete"){
      order.isDone = true
    }

    if (status === "cancelled"){
      order.status = "cancelled";
    }

    if(status === "unassigned"){
      order.status = "pending";
      order.deliveryAgent = null;
    }

    await order.save();
    res.json({ message: "Order status updated", order });
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
};


module.exports = {
  getDashboard,
  getUsers,
  getOrders,
  assignDeliveryAgent,
  updateCylinderPrice,
  getDeliveryReport,
  getConsumerUsageReport,
  registerUser,
  updateInventory,
  getInventoryHistory,
  setOrderStatus
};
