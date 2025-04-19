const express = require("express");
const {
  updateInventory,
  getProfile,
  getAssignedOrders,
  updateOrderStatus,
  getDeliveryHistory,
  getDashboardData,
  getOrderDetails,
  
} = require("../controllers/deliveryAgentController");
const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();


router.get("/profile", protect, authorize("delivery_agent"), getProfile);

// Order Management
router.get("/orders/assigned", protect, getAssignedOrders);
router.get('/orders/:orderId', protect, authorize("delivery_agent"), getOrderDetails);
router.patch("/orders/:orderId/status", protect, authorize("delivery_agent"), updateOrderStatus);
router.get("/orders/history", protect, authorize("delivery_agent"), getDeliveryHistory);

router.get("/dashboard", protect, authorize("delivery_agent"), getDashboardData);

router.post("/inventory", protect, authorize("delivery_agent"), updateInventory);



module.exports = router;
