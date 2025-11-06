const User = require("../models/User.model");
const Order = require("../models/Order.model");
const CylinderTransaction = require("../models/CylinderTransaction.model");

// Utility function to group records by month
const groupByMonth = (data, dateField = 'createdAt') => {
  const result = {};
  data.forEach(item => {
    const date = new Date(item[dateField]);
    const key = `${date.getFullYear()}-${date.getMonth() + 1}`;
    result[key] = (result[key] || 0) + 1;
  });
  return result;
};

exports.getAgentAnalytics = async (req, res) => {
  try {
    const agent = await User.findById(req.params.id).lean();
    if (!agent || agent.role !== "delivery_agent")
      return res.status(404).json({ message: "Delivery agent not found" });

    const orders = await Order.find({ deliveryAgent: agent._id }).populate("consumer", "name").sort({ createdAt: -1 }).lean().limit(20);
    const currentOrders = orders.filter(o => !o.isDone &&  ["pending", "assigned", "pickedup", "in-transit", "partial-delivery"].includes(o.status));
    const previousOrders = orders.filter(o => o.isDone || ["delivered", "cancelled"].includes(o.status));

    const graphData = groupByMonth(orders);

    res.json({
      basicInfo: {
        name: agent.name,
        phone: agent.phone,
        email: agent.email,
        agency: agent.agency,
      },
      inventory: agent.inventory,
      currentOrders,
      previousOrders,
      usageGraph: graphData,
    });
  } catch (err) {
    console.error("Agent Analytics Error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

exports.getConsumerAnalytics = async (req, res) => {
  try {
    const consumer = await User.findById(req.params.id).lean();
    if (!consumer || consumer.role !== "consumer")
      return res.status(404).json({ message: "Consumer not found" });

    const orders = await Order.find({ consumer: consumer._id }).sort({ createdAt: -1 }).lean().limit(20);
    const transactions = await CylinderTransaction.find({
      $or: [{ from: consumer._id }, { to: consumer._id }],
    }).sort({ createdAt: -1 }).lean().limit(50);

    const currentOrders = orders.filter(o => !o.isDone &&  ["pending", "assigned", "pickedup", "in-transit", "partial-delivery"].includes(o.status));
    const previousOrders = orders.filter(o => o.isDone || ["delivered", "cancelled"].includes(o.status));

    const graphData = groupByMonth(transactions);

    res.json({
      basicInfo: {
        _id: consumer._id,
        name: consumer.name,
        phone: consumer.phone,
        email: consumer.email,
        address: consumer.address,
        agency: consumer.agency,
        credit: consumer.credit
      },
      inventory: consumer.inventory,
      currentOrders,
      previousOrders,
      transactions,
      usageGraph: graphData,
    });
  } catch (err) {
    console.error("Consumer Analytics Error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
