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
    const orders = await Order.find({ deliveryAgent: req.user.id, status: { $in: ["assigned", "pickedup","in-transit"] } })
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

    const userId = req.user._id

    const validStatuses = ["pickedup","in-transit" ,"delivered"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid status update" });
    }

    const order = await Order.findById(orderId);
    if (!order || order.deliveryAgent.toString() !== userId.toString()) {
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


exports.getDashboardData = async (req, res) => {
  try {
    const deliveryAgentId = req.user.id;

    // Fetch total orders assigned to the delivery agent
    const totalOrders = await Order.countDocuments({ deliveryAgent: deliveryAgentId });

    // Fetch pending orders assigned to the delivery agent
    const pendingOrders = await Order.countDocuments({ deliveryAgent: deliveryAgentId, status: "pending" });

    // Fetch completed (delivered) orders
    const completedOrders = await Order.countDocuments({ deliveryAgent: deliveryAgentId, status: "delivered" });

    // Fetch the latest delivery report for truck inventory
    const latestReport = await User.findOne({ _id: deliveryAgentId })
      .sort({ reportDate: -1 })

    res.json({
      totalOrders,
      pendingOrders,
      completedOrders,
      inventory: latestReport ? latestReport.truckInventory : { filledCylinders: 0, emptyCylinders: 0 },
      totalDeliveries: latestReport ? latestReport.totalDeliveries : 0,
    });
  } catch (error) {
    console.error("Error fetching dashboard data:", error);
    res.status(500).json({ message: "Server error" });
  }
};


exports.getOrderDetails = async (req,res) => {
  try {
    const {orderId} = req.params

    const order = await Order.findById(orderId)
      .populate("consumer", "name address phone")
      .populate("agency", "name");

    if(!order) {
      res.status(500).json({ message: "Order not found" });
    }
    
    res.json(order)
  } catch (error) {
    console.error("Error fetching getOrderDetails data:", error);
    res.status(500).json({ message: "Server error" });
  }
}


exports.getConsumerData = async (req, res) => {
  try {
    const agencyId = req.user.agency;

    const consumers = await User.find({ agency: agencyId, role: "consumer" }).select("-password");

    res.json(consumers);
  } catch (error) { 
    res.status(500).json({ message: "Server error" });
  }
};