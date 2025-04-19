const CylinderTransactionModel = require("../models/CylinderTransaction.model");
const User = require("../models/User.model");




exports.getConsumerData = async (req, res) => {
    try {
      const agencyId = req.user.agency;
  
      const consumers = await User.find({ agency: agencyId, role: "consumer" }).select("-password");
  
      res.json(consumers);
    } catch (error) { 
      res.status(500).json({ message: "Server error" });
    }
  };

  exports.getCustomerById = async (req, res) => {
    try {
      const { customerId } = req.params;
  
      const customer = await User.findById(customerId).select("-password");
  
      if (!customer) {
        return res.status(404).json({ message: "Customer not found" });
      }
  
      res.json(customer);
    } catch (error) {
      res.status(500).json({ message: "Server error" });
    }
  };

  exports.updateInventory = async (req, res) => {
    try {
      const { customerId, inventory } = req.body;
      const userId = req.user._id;
  
      const deliveryAgent = await User.findById(userId);
      if (!deliveryAgent) {
        return res.status(404).json({ message: "Delivery agent not found" });
      }
  
      const customer = await User.findById(customerId);
      if (!customer) {
        return res.status(404).json({ message: "Customer not found" });
      }
  
      // 🔍 Validation: Ensure customer has enough filled inventory
      for (let key of Object.keys(inventory)) {
        const requestedQty = inventory[key];
        const customerQty = customer.inventory.filled.get(key) || 0;
  
        if (customerQty < requestedQty) {
          return res.status(400).json({
            message: `Insufficient filled cylinders of '${key}' in customer's inventory`,
          });
        }
      }
  
      // ✅ Transfer inventory
      Object.keys(inventory).forEach((key) => {
        const qty = inventory[key];
  
        // Update delivery agent's empty inventory
        deliveryAgent.inventory.empty.set(
          key,
          (deliveryAgent.inventory.empty.get(key) || 0) + qty
        );
  
        // Deduct from customer's filled inventory
        customer.inventory.filled.set(
          key,
          (customer.inventory.filled.get(key) || 0) - qty
        );
      });
  
      await deliveryAgent.save();
      await customer.save();

      const newTransaction = await CylinderTransactionModel.create({
          from: deliveryAgent._id,
          to: customer._id,
          agency: deliveryAgent.agency,
          type: "pickup",
          cylinders: inventory
      })

      await newTransaction.save();
  
      res.status(200).json({ message: "Inventory updated successfully", user: customer });
    } catch (error) {
      console.error("Inventory update error:", error);
      res.status(500).json({ message: "Server error", error });
    }
  };
  