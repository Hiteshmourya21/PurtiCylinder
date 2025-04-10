const mongoose = require("mongoose");

const agencySchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  createdAt: { type: Date, default: Date.now },
  subscriptionStatus: { type: String, enum: ["active", "inactive"], default: "active" },
  cylinderTypes: [{ type: Number }], // e.g. [15, 17, 21]
});

module.exports = mongoose.model("Agency", agencySchema);
