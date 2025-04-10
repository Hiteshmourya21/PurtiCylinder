const mongoose = require("mongoose");

const emptyPickUpSchema = new mongoose.Schema({
    deliveryAgent: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    consumer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    quantity: { 
        17: { type: Number, default: 0 },
        19: { type: Number, default: 0 },
        21: { type: Number, default: 0 }
     },
    createdAt: { type: Date, default: Date.now },
},{ timestamps: true });

module.exports = mongoose.model("EmptyPickUp", emptyPickUpSchema);