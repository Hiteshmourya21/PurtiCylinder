const express = require("express");
const {
  registerAgency,
  register,
  login,
  logout,
  me
} = require("../controllers/authController");
const { 
  updateCylinderPrices, 
  getUserCylinderPrices, 
  getAllCustomerPrices 
} = require("../controllers/cylinder.controller");
const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();

// Auth routes
router.post("/register-agency", registerAgency);
router.post("/register", register);
router.post("/login", login);
router.post("/logout", logout);
router.get("/me", protect, me);

// Cylinder price management routes
router.put("/update-cylinder-prices", protect, authorize("admin"), updateCylinderPrices);
router.get("/user-cylinder-prices/:userId", protect, getUserCylinderPrices);
router.get("/all-customer-prices", protect, authorize("admin"), getAllCustomerPrices);

module.exports = router;