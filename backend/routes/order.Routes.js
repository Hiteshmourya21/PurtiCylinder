const express = require("express");


const { protect, authorize } = require("../middleware/authMiddleware");
const { storeOrder } = require("../controllers/order.controller");

const router = express.Router();


// router.use();

router.post("/",storeOrder);



module.exports = router;
