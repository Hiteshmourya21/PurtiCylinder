const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema({
  consumer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  agency: { type: mongoose.Schema.Types.ObjectId, ref: "Agency", required: true },
  deliveryAgent: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  quantity: { type: Map, of: Number, default: {} },
  originQuantity: { type: Map, of: Number, default: {} },
  
  // Add new payment tracking fields
  totalAmount: { type: Number, default: 0 }, // Total order amount
  amountCollected: { type: Number, default: 0 }, // Total collected so far
  amountRemaining: { type: Number, default: 0 }, // Remaining to collect
  
  // Track payment history
  paymentHistory: [{
    amount: Number,
    method: { type: String, enum: ["cash", "upi", "credit", "card"] },
    receiptNumber: String,
    collectedAt: { type: Date, default: Date.now }
  }],
  
  status: {
    type: String,
    enum: ["pending", "assigned", "pickedup", "in-transit", "partial-delivery", "delivered", "cancelled"],
    default: "pending",
  },
  
  paymentStatus: {
    type: String,
    enum: ["unpaid", "partial-paid", "paid"],
    default: "unpaid",
  },
  
  payment: {
    method: {
      type: String,
      enum: ["cash", "upi", "credit", "card"],
      default: "cash",
    },
    amount: Number,
    receiptNumber: String
  },
  
  isDone: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Order", orderSchema);
