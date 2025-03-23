const mongoose = require("mongoose");

const inventorySchema = new mongoose.Schema({
  agency: { type: mongoose.Schema.Types.ObjectId, ref: "Agency", required: true },
  filledCylinders: { type: Number, default: 0 },
  emptyCylinders: { type: Number, default: 0 },
  lastUpdated: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Inventory", inventorySchema);
