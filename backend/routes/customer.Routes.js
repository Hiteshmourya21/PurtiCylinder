const express = require("express");


const { protect, authorize } = require("../middleware/authMiddleware")
const { getConsumerData,getCustomerById,updateInventory } = require("../controllers/customer.controller");

const router = express.Router();


router.use(protect);

router.get("/",getConsumerData);
router.get("/:customerId", getCustomerById);

router.post("/inventory/pickup", protect, authorize("delivery_agent"), updateInventory);



module.exports = router;
