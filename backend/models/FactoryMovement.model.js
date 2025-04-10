const mongoose = require("mongoose");

const factoryMovementSchema = new mongoose.Schema({
  agency: { type: mongoose.Schema.Types.ObjectId, ref: "Agency" },
  type: { type: String, enum: ["incoming", "outgoing"], required: true },
  cylinders: { type: Map, of: Number, default: {} },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("FactoryMovement", factoryMovementSchema);
