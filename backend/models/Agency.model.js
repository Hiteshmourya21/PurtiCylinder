const mongoose = require("mongoose");

const agencySchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, // Admin user
  createdAt: { type: Date, default: Date.now },
  subscriptionStatus: { type: String, enum: ["active", "inactive"], default: "active" },
});

module.exports = mongoose.model("Agency", agencySchema);
