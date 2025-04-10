const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  phone: String,
  role: { type: String, enum: ["admin", "delivery_agent", "consumer"], required: true },
  agency: { type: mongoose.Schema.Types.ObjectId, ref: "Agency", required: true },
  address: String,
  cylinderPrice: Number,
  createdAt: { type: Date, default: Date.now },
  inventory: {
    filled: { type: Map, of: Number, default: {} },  // dynamic sizes like {15: 2, 17: 5}
    empty: { type: Map, of: Number, default: {} },
    lastUpdated: { type: Date, default: Date.now }
  }
});

module.exports = mongoose.model("User", userSchema);
