const express = require("express");
const {
  getDashboard,
  updateInventory,
  getUsers,
  getOrders,
  assignDeliveryAgent,
  getDeliveryReport,
  getConsumerUsageReport,
  registerUser,
  getInventoryHistory,
  setOrderStatus,
  
} = require("../controllers/adminController");

const {
  updateCylinderPrices,
  getAllCustomerPrices,
  updateMaxCredit,
  updateResetCredit
} = require("../controllers/cylinder.controller");

const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();


router.use(protect, authorize("admin"));

router.get("/dashboard", getDashboard);

router.get("/users", getUsers);
router.post("/register-user", registerUser); 

router.get("/orders", getOrders);
router.patch("/orders/assign", assignDeliveryAgent);
router.post("/orders/status", setOrderStatus);

router.get("/reports/delivery", getDeliveryReport);
router.get("/reports/consumer", getConsumerUsageReport);

router.patch("/inventory", updateInventory);
router.get("/inventory/history", getInventoryHistory);

// Cylinder price management routes
router.put("/update-cylinder-prices", updateCylinderPrices);
router.get("/all-customer-prices", getAllCustomerPrices);

//Max Credit Management
router.put("/update-max-credit", updateMaxCredit);
router.put("/update-reset-credit", updateResetCredit);


module.exports = router;
