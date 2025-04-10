const mongoose = require("mongoose");

const emptyPickUpSchema = new mongoose.Schema({
    agency: { type: mongoose.Schema.Types.ObjectId, ref: "Agency", required: true },
    type: { type: String, required: true, enum: ["filled", "empty"] },
    quantity: { 
        17: { type: Number, default: 0 },
        19: { type: Number, default: 0 },
        21: { type: Number, default: 0 }
     },
    createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("EmptyPickUp", emptyPickUpSchema);