const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  phone: { type: String },
  role: { type: String, enum: ["admin", "delivery_agent", "consumer"], required: true },
  agency: { type: mongoose.Schema.Types.ObjectId, ref: "Agency", required: true },
  address: { type: String }, 
  cylinderPrice: { type: Number, default: null }, 
  createdAt: { type: Date, default: Date.now },
  inventory: {
    filledCylinder: {
      17:{ type: Number, default: 0 },
      19:{ type: Number, default: 0 },
      21:{ type: Number, default: 0 },
    },
    emptyCylinder: {
      17:{ type: Number, default: 0 },
      19:{ type: Number, default: 0 },
      21:{ type: Number, default: 0 },
    },
    lastUpdated: { type: Date, default: Date.now },
  }
});

module.exports = mongoose.model("User", userSchema);
