const User = require("../models/User.model");
const Order = require("../models/Order.model");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const CylinderTransactionModel = require("../models/CylinderTransaction.model");

// Login Delivery Agent

exports.updateInventory = async (req, res) => {
  try {
    const user = req.user;
    const deliveryAgent = await User.findById(user._id);
    const { action, filled = {}, empty = {} } = req.body;

    if (!deliveryAgent) {
      return res.status(404).json({ message: "Delivery agent not found" });
    }

    const agencyAdmin = await User.findOne({ role: "admin", agency: user.agency });

    if (!agencyAdmin) {
      return res.status(404).json({ message: "Agency admin not found" });
    }

    // Validate inventory limits before processing
    const validateInventory = () => {
      if (action === "pickup") {
        // Admin must have enough to give
        for (let key of Object.keys(filled)) {
          const adminQty = agencyAdmin.inventory.filled.get(key) || 0;
          if (adminQty < filled[key]) {
            return `Not enough filled '${key}' in admin's inventory`;
          }
        }

        for (let key of Object.keys(empty)) {
          const adminQty = agencyAdmin.inventory.empty.get(key) || 0;
          if (adminQty < empty[key]) {
            return `Not enough empty '${key}' in admin's inventory`;
          }
        }
      } else if (action === "drop") {
        // Agent must have enough to drop
        for (let key of Object.keys(filled)) {
          const agentQty = deliveryAgent.inventory.filled.get(key) || 0;
          if (agentQty < filled[key]) {
            return `Not enough filled '${key}' in delivery agent's inventory`;
          }
        }

        for (let key of Object.keys(empty)) {
          const agentQty = deliveryAgent.inventory.empty.get(key) || 0;
          if (agentQty < empty[key]) {
            return `Not enough empty '${key}' in delivery agent's inventory`;
          }
        }
      }
      return null;
    };

    const errorMessage = validateInventory();
    if (errorMessage) {
      return res.status(400).json({ message: errorMessage });
    }

    // Proceed with inventory update
    if (action === "pickup") {
      Object.keys(filled).forEach((key) => {
        deliveryAgent.inventory.filled.set(key, (deliveryAgent.inventory.filled.get(key) || 0) + filled[key]);
        agencyAdmin.inventory.filled.set(key, (agencyAdmin.inventory.filled.get(key) || 0) - filled[key]);
      });

      Object.keys(empty).forEach((key) => {
        deliveryAgent.inventory.empty.set(key, (deliveryAgent.inventory.empty.get(key) || 0) + empty[key]);
        agencyAdmin.inventory.empty.set(key, (agencyAdmin.inventory.empty.get(key) || 0) - empty[key]);
      });
    } else if (action === "drop") {
      Object.keys(filled).forEach((key) => {
        deliveryAgent.inventory.filled.set(key, (deliveryAgent.inventory.filled.get(key) || 0) - filled[key]);
        agencyAdmin.inventory.filled.set(key, (agencyAdmin.inventory.filled.get(key) || 0) + filled[key]);
      });

      Object.keys(empty).forEach((key) => {
        deliveryAgent.inventory.empty.set(key, (deliveryAgent.inventory.empty.get(key) || 0) - empty[key]);
        agencyAdmin.inventory.empty.set(key, (agencyAdmin.inventory.empty.get(key) || 0) + empty[key]);
      });
    }

    await deliveryAgent.save();
    await agencyAdmin.save();

    res.status(200).json({ message: "Inventory updated successfully" });
  } catch (error) {
    console.error("Update inventory error:", error);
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
    const orders = await Order.find({ deliveryAgent: req.user.id, status: { $in: ["assigned", "pickedup","in-transit", "partial-delivery"] } })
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
    const { status, data } = req.body;
    const userId = req.user._id;

    const validStatuses = ["pickedup", "in-transit", "delivered", "partial-delivery"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid status update" });
    }

    const order = await Order.findById(orderId);
    if (!order || order.deliveryAgent.toString() !== userId.toString()) {
      return res.status(404).json({ message: "Order not found or unauthorized" });
    }

    const deliveryAgent = await User.findById(userId);
    if (!deliveryAgent) {
      return res.status(404).json({ message: "Delivery agent not found" });
    }

    const customer = await User.findById(order.consumer);
    if (!customer) {
      return res.status(404).json({ message: "Customer not found" });
    }

    // PARTIAL DELIVERY LOGIC
    if (status === "partial-delivery") {
      const { deliveredQuantity, paymentData } = data || {};

      if (!deliveredQuantity) {
        return res.status(400).json({ message: "Delivered quantity required" });
      }

      // Check inventory
      for (const [category, quantity] of Object.entries(deliveredQuantity)) {
        const agentStock = deliveryAgent.inventory.filled.get(category) || 0;
        if (quantity > agentStock) {
          return res.status(400).json({
            message: `Insufficient ${category} cylinders in inventory. Available: ${agentStock}, Trying to deliver: ${quantity}`,
          });
        }
      }

      // Update order quantities
      for (const [category, quantity] of Object.entries(deliveredQuantity)) {
        if (order.quantity.has(category)) {
          const currentQty = order.quantity.get(category);
          order.quantity.set(category, Math.max(0, currentQty - quantity));
        }
      }
      order.markModified("quantity");

      // Update delivery agent inventory
      for (const [category, quantity] of Object.entries(deliveredQuantity)) {
        if (deliveryAgent.inventory.filled.has(category)) {
          deliveryAgent.inventory.filled.set(
            category,
            deliveryAgent.inventory.filled.get(category) - quantity
          );
        }
      }
      deliveryAgent.markModified("inventory.filled");

      // Update customer inventory
      for (const [category, quantity] of Object.entries(deliveredQuantity)) {
        if (customer.inventory.filled.has(category)) {
          customer.inventory.filled.set(
            category,
            customer.inventory.filled.get(category) + quantity
          );
        }
      }
      customer.markModified("inventory.filled");

      // HANDLE PARTIAL PAYMENT
      if (paymentData) {
        const { paymentMethod, amountCollected, receiptNumber } = paymentData;
        
        if (amountCollected && amountCollected > 0) {
          // Validate payment amount
          if (amountCollected > order.amountRemaining) {
            return res.status(400).json({
              message: `Amount collected (${amountCollected}) exceeds remaining amount (${order.amountRemaining})`,
            });
          }

          // Handle credit payment
          if (paymentMethod === "credit") {
            if (!customer.credit || typeof customer.credit.current !== "number") {
              return res.status(400).json({ message: "Customer credit information not available" });
            }

            const availableCredit = customer.credit.max - customer.credit.current;
            if (amountCollected > availableCredit) {
              return res.status(400).json({
                message: "Insufficient credit limit",
                availableCredit,
                requestedAmount: amountCollected,
              });
            }

            // Update customer credit
            customer.credit.current += amountCollected;
            customer.markModified("credit");
          }

          // Record payment in history
          order.paymentHistory.push({
            amount: amountCollected,
            method: paymentMethod,
            receiptNumber: receiptNumber || "",
            collectedAt: new Date(),
          });

          // Update payment totals
          order.amountCollected += amountCollected;
          order.amountRemaining = order.totalAmount - order.amountCollected;

          // Update payment status
          if (order.amountRemaining === 0) {
            order.paymentStatus = "paid";
          } else if (order.amountCollected > 0) {
            order.paymentStatus = "partial-paid";
          }
        }
      }

      // Set order status
      order.status = "partial-delivery";
    }
    // FULL DELIVERY LOGIC
    else if (status === "delivered") {
      const { paymentMethod, amountCollected, receiptNumber } = data || {};

      // Handle final payment
      if (order.amountRemaining > 0) {
        if (!paymentMethod || !amountCollected) {
          return res.status(400).json({ message: "Payment method and amount required" });
        }

        // Validate payment amount
        if (amountCollected !== order.amountRemaining) {
          return res.status(400).json({
            message: `Amount collected (${amountCollected}) must equal remaining amount (${order.amountRemaining})`,
          });
        }

        // Handle credit payment
        if (paymentMethod === "credit") {
          if (!customer.credit || typeof customer.credit.current !== "number") {
            return res.status(400).json({ message: "Customer credit information not available" });
          }

          const availableCredit = customer.credit.max - customer.credit.current;
          if (amountCollected > availableCredit) {
            return res.status(400).json({
              message: "Insufficient credit limit",
              availableCredit,
              requestedAmount: amountCollected,
            });
          }

          customer.credit.current += amountCollected;
          customer.markModified("credit");
        }

        // Record final payment
        order.paymentHistory.push({
          amount: amountCollected,
          method: paymentMethod,
          receiptNumber: receiptNumber || "",
          collectedAt: new Date(),
        });

        order.amountCollected += amountCollected;
        order.amountRemaining = 0;
      }

      order.paymentStatus = "paid";
      order.status = "delivered";

      // Calculate actual delivered quantity
      const actualDeliveredQuantity = {};
      for (const [category, originalQty] of order.originQuantity.entries()) {
        const remainingQty = order.quantity.get(category) || 0;
        actualDeliveredQuantity[category] = originalQty - remainingQty;
      }

      // Create Cylinder Transaction
      const newTransaction = await CylinderTransactionModel.create({
        type: "drop",
        from: deliveryAgent._id,
        to: customer._id,
        agency: order.agency,
        cylinders: actualDeliveredQuantity,
      });

      if (!newTransaction) {
        return res.status(500).json({ message: "Error creating cylinder transaction" });
      }
    } else {
      // For pickedup, in-transit
      order.status = status;
    }

    await deliveryAgent.save();
    await customer.save();
    await order.save();

    res.json({ message: "Order updated", order });
  } catch (error) {
    console.error("Order status update error:", error);
    res.status(500).json({ message: "Server error" });
  }
};



// Get Delivery History
exports.getDeliveryHistory = async (req, res) => {
  try {
    const deliveryAgentId = req.user._id;

    const history = await Order.find({ deliveryAgent: deliveryAgentId, status: "delivered" })
      .populate("consumer", "name address")
      .populate("agency", "name");

    
    res.json(history);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};


exports.getDashboardData = async (req, res) => {
  try {
    const deliveryAgentId = req.user._id;

    // Get today's start and end time
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    // Fetch today's assigned orders
    const totalOrders = await Order.countDocuments({
      deliveryAgent: deliveryAgentId,
      createdAt: { $gte: startOfToday, $lte: endOfToday },
    });

    // Fetch today's pending orders
    const pendingOrders = await Order.countDocuments({
      deliveryAgent: deliveryAgentId,
      status: "pending",
      createdAt: { $gte: startOfToday, $lte: endOfToday },
    });

    // Fetch today's completed orders
    const completedOrders = await Order.countDocuments({
      deliveryAgent: deliveryAgentId,
      status: "delivered",
      createdAt: { $gte: startOfToday, $lte: endOfToday },
    });

    // Today's total cylinders dropped
    const totalCylinders = await CylinderTransactionModel.aggregate([
      {
        $match: {
          type: "drop",
          from: deliveryAgentId,
          createdAt: { $gte: startOfToday, $lte: endOfToday },
        },
      },
      {
        $project: {
          cylindersArray: { $objectToArray: "$cylinders" }
        }
      },
      { $unwind: "$cylindersArray" },
      {
        $group: {
          _id: null,
          totalCylinders: { $sum: "$cylindersArray.v" }
        }
      }
    ]);

    // Weekly delivery trend (past 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6); // include today

    const weeklyDeliveries = await Order.aggregate([
      {
        $match: {
          deliveryAgent: deliveryAgentId,
          status: "delivered",
          createdAt: { $gte: sevenDaysAgo, $lte: endOfToday }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$createdAt" }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } } // sort by date ascending
    ]);

    // Format result to always include all 7 days
    const resultMap = {};
    weeklyDeliveries.forEach(day => {
      resultMap[day._id] = day.count;
    });

    const chartLabels = [];
    const chartValues = [];

    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateString = date.toISOString().split("T")[0]; // yyyy-mm-dd
      chartLabels.push(date.toLocaleDateString('en-US', { weekday: 'short' })); // "Mon", "Tue", etc.
      chartValues.push(resultMap[dateString] || 0);
    }

    // Fetch latest delivery report (optional)
    const latestReport = await User.findOne({
      _id: deliveryAgentId,
      reportDate: { $gte: startOfToday, $lte: endOfToday }
    }).sort({ reportDate: -1 });

    res.json({
      totalOrders,
      todayAssigned: pendingOrders,
      todayCompleted: completedOrders,
      todayCylinders: totalCylinders[0]?.totalCylinders || 0,
      inventory: latestReport ? latestReport.truckInventory : { filledCylinders: 0, emptyCylinders: 0 },
      totalDeliveries: latestReport ? latestReport.totalDeliveries : 0,
      weeklyDeliveries: {
        labels: chartLabels,    // ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        data: chartValues       // [3, 5, 2, 4, 0, 1, 6]
      }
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
      .populate("consumer", "name address phone credit")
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


