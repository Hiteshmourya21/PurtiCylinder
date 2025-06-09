const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  phone: String,
  role: { type: String, enum: ["admin", "delivery_agent", "consumer"], required: true },
  agency: { type: mongoose.Schema.Types.ObjectId, ref: "Agency", required: true },
  address: String,

  // Cylinder-specific prices for the user
  cylinderPrices: {
    type: Map,
    of: Number,
    default: {}
  },

  credit:{
    max: { type: Number, default: 0 },
    current: { type: Number, default: 0 },
  },

  createdAt: { type: Date, default: Date.now },
  inventory: {
    filled: { type: Map, of: Number, default: {} },
    empty: { type: Map, of: Number, default: {} },
    lastUpdated: { type: Date, default: Date.now }
  }
});

module.exports = mongoose.model("User", userSchema);
