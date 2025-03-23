const mongoose = require("mongoose");

const deliveryReportSchema = new mongoose.Schema({
  deliveryAgent: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  totalDeliveries: { type: Number, default: 0 },
  truckInventory: {
    filledCylinders: { type: Number, default: 0 },
    emptyCylinders: { type: Number, default: 0 },
  },
  reportDate: { type: Date, default: Date.now },
});

module.exports = mongoose.model("DeliveryReport", deliveryReportSchema);
