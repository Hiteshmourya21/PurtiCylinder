const express = require("express");
const {
  loginDeliveryAgent,
  getProfile,
  getAssignedOrders,
  updateOrderStatus,
  getDeliveryHistory,
} = require("../controllers/deliveryAgentController");
const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();

// Authentication & Profile Management
router.post("/login", loginDeliveryAgent);
router.get("/profile", protect, authorize("delivery_agent"), getProfile);

// Order Management
router.get("/orders", protect, getAssignedOrders);
router.put("/orders/:orderId", protect, authorize("delivery_agent"), updateOrderStatus);
router.get("/orders/history", protect, authorize("delivery_agent"), getDeliveryHistory);


module.exports = router;
