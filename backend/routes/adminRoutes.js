const express = require("express");
const {
  getDashboard,
  updateInventory,
  getUsers,
  getOrders,
  assignDeliveryAgent,
  updateCylinderPrice,
  getDeliveryReport,
  getConsumerUsageReport,
  registerUser,
} = require("../controllers/adminController");

const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();


router.use(protect, authorize("admin"));

router.get("/dashboard", getDashboard);
router.patch("/inventory", updateInventory);
router.get("/users", getUsers);
router.get("/orders", getOrders);
router.patch("/orders/assign", assignDeliveryAgent);
router.patch("/pricing", updateCylinderPrice);
router.get("/reports/delivery", getDeliveryReport);
router.get("/reports/consumer", getConsumerUsageReport);
router.post("/register-user", registerUser); 

module.exports = router;
