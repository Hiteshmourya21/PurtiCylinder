const OrderModel = require("../models/Order.model");
const User = require("../models/User.model");

const storeOrder = async (req, res) => {
    try {
        const {email,quantity} = req.body;

        const existUser = await User.findOne({email});

        if(!existUser) {
            return res.status(400).json({message: "User doesn't exist"});
        }
        const cylinderPrices = existUser.cylinderPrices
        let totalAmount = 0;
        for (const key in quantity) {
        if (cylinderPrices[key] !== undefined) {
            totalAmount += cylinderPrices[key]* quantity[key];
        }
        else{
            totalAmount += (key*100)* quantity[key];
        }
        }
        const newOrder = new OrderModel({
            consumer: existUser._id,
            agency: existUser.agency,
            quantity,
            originQuantity: quantity,
            totalAmount
        })
        console.log(cylinderPrices,quantity,totalAmount);

        await newOrder.save();
        res.json(newOrder);
    } catch (error) {
        
    }
}


module.exports = {
    storeOrder
}