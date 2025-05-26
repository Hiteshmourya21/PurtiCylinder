const User = require("../models/User.model");
const Agency = require("../models/Agency.model");

// Update cylinder prices for a specific customer
const updateCylinderPrices = async (req, res) => {
  try {
    const { userId, cylinderPrices } = req.body;

    if (!userId || !cylinderPrices) {
      return res.status(400).json({ message: "User ID and cylinder prices are required" });
    }

    // Find the user
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Verify the user belongs to the admin's agency
    if (user.agency.toString() !== req.user.agency.toString()) {
      return res.status(403).json({ message: "You can only update prices for users in your agency" });
    }

    // Update the user's cylinder prices
    await User.findByIdAndUpdate(userId, { cylinderPrices });

    res.status(200).json({ message: "Cylinder prices updated successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get cylinder prices for a specific customer
const getUserCylinderPrices = async (req, res) => {
  try {
    const { userId } = req.params;

    // Find the user
    const user = await User.findById(userId).select("cylinderPrices");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Verify the user belongs to the admin's agency or is the user themselves
    if (
      req.user.role !== "admin" && 
      user.agency.toString() !== req.user.agency.toString() && 
      userId !== req.user.id
    ) {
      return res.status(403).json({ message: "Unauthorized" });
    }

    res.status(200).json({ cylinderPrices: user.cylinderPrices });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get all customers with their cylinder prices
const getAllCustomerPrices = async (req, res) => {
  try {
    // Only admin can access all customer prices
    if (req.user.role !== "admin") {
      return res.status(403).json({ message: "Unauthorized" });
    }

    const customers = await User.find({ 
      agency: req.user.agency,
      role: "consumer" 
    }).select("name email cylinderPrices");

    res.status(200).json({ customers });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

module.exports = { updateCylinderPrices, getUserCylinderPrices, getAllCustomerPrices };