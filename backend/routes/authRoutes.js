const express = require("express");
const {
  registerAgency,
  register,
  login,
  logout,
  me,
} = require("../controllers/authController");
const { protect, authorize } = require("../middleware/authMiddleware");
const router = express.Router();

router.post("/register-agency", registerAgency); // Register a new agency with an admin user
router.post("/register", register); // Register other users under an agency
router.post("/login", login);
router.post("/logout", logout);
router.get("/me", protect, authorize("admin"), me);

module.exports = router;
