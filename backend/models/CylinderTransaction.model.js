const mongoose = require("mongoose");

const cylinderTransactionSchema = new mongoose.Schema({
  type: { type: String, enum: ["drop", "pickup"], required: true },
  from: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, // delivery agent
  to: { type: mongoose.Schema.Types.ObjectId, ref: "User" },   // consumer
  agency: { type: mongoose.Schema.Types.ObjectId, ref: "Agency" },
  cylinders: { type: Map, of: Number, default: {} }, // e.g., {15: 1, 17: 2}
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("CylinderTransaction", cylinderTransactionSchema);
