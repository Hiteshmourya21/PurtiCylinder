const express = require("express");
const { getDashboard, placeOrder, getOrders, getProfile } = require("../controllers/user.controller");
const {getUserCylinderPrices,updateCreditScore} = require("../controllers/cylinder.controller");
const { protect } = require("../middleware/authMiddleware");
const router = express.Router();

router.use(protect);

// Dashboard route (usage & order chart)
router.get("/dashboard", getDashboard);

// Place a new order
router.post("/order", placeOrder);

// Get all orders
router.get("/orders", getOrders);

// Get profile (user info & inventory)
router.get("/profile", getProfile);

router.get("/user-cylinder-prices/:userId", getUserCylinderPrices);

//Credit Management 
router.put("/update-credit", updateCreditScore)

module.exports = router;
