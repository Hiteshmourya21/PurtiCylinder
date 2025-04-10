const mongoose = require("mongoose");

const factoryMovementSchema = new mongoose.Schema({
  agency: { type: mongoose.Schema.Types.ObjectId, ref: "Agency" },
  status: { type: String, enum: ["Filled Cylinder", "Empty Cylinder"], required: true },
  quantities: { type: Map, of: Number, default: {} },
  orderedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("FactoryMovement", factoryMovementSchema);
