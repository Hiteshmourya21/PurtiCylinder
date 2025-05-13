const express = require("express");
const router = express.Router();
const { getAgentAnalytics, getConsumerAnalytics } = require("../controllers/analytics.controller");
const { protect } = require("../middleware/authMiddleware");

// router.use(protect);
router.get("/agent/:id", getAgentAnalytics);
router.get("/consumer/:id", getConsumerAnalytics);

module.exports = router;
