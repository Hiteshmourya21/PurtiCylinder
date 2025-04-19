const OrderModel = require("../models/Order.model");
const User = require("../models/User.model");

const storeOrder = async (req, res) => {
    try {
        const {email,quantity} = req.body;

        const existUser = await User.findOne({email});

        if(!existUser) {
            return res.status(400).json({message: "User doesn't exist"});
        }

        const newOrder = new OrderModel({
            consumer: existUser._id,
            agency: existUser.agency,
            quantity,
            originQuantity: quantity
        })

        await newOrder.save();
        res.json(newOrder);
    } catch (error) {
        
    }
}


module.exports = {
    storeOrder
}