const express = require("express");
const {
  registerAgency,
  register,
  login,
  logout,
  me
} = require("../controllers/authController");

const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();

// Auth routes
router.post("/register-agency", registerAgency);
router.post("/register", register);
router.post("/login", login);
router.post("/logout", logout);
router.get("/me", protect, me);


module.exports = router;