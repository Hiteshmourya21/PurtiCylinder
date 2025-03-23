const express = require("express");
const { registerAgency, register, login, logout } = require("../controllers/authController");
const router = express.Router();

router.post("/register-agency", registerAgency); // Register a new agency with an admin user
router.post("/register", register); // Register other users under an agency
router.post("/login", login);
router.post("/logout", logout);

module.exports = router;
