const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema({
  consumer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  agency: { type: mongoose.Schema.Types.ObjectId, ref: "Agency", required: true },
  deliveryAgent: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  quantity: { 
    17: { type: Number, default: 0 },
    19: { type: Number, default: 0 },
    21: { type: Number, default: 0 }
  },
  status: {
    type: String,
    enum: ["pending", "assigned","pickedup","in-transit", "delivered", "cancelled"],
    default: "pending",
  },
  paymentStatus: {
    type: String,
    enum: ["unpaid", "paid"],
    default: "unpaid",
  },
  paymentType: {
    type: String,
    enum: ["cash", "upi"],
    default: "cash",
  },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Order", orderSchema);
