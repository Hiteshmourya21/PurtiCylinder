const express = require("express");

const {
  registerAgency,
  register,
  login,
  logout,
  me,
} = require("../controllers/authController");

const { protect, authorize } = require("../middleware/authMiddleware");
// const InventoryModel = require("../models/Inventory.model");
const router = express.Router();

router.post("/register-agency", registerAgency); // Register a new agency with an admin user
router.post("/register", register); // Register other users under an agency
router.post("/login", login);
router.post("/logout", logout);

router.get("/me",protect, me);

// router.post("/test",protect , async(req, res) => {
//   const agency = req.user.agency;
//   const inventory = await InventoryModel.create({ agency: agency });
//   await inventory.save();
//   res.json(inventory);
// });


module.exports = router;
