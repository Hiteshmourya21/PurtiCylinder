const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("path");

const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const deliveryAgentRoutes = require("./routes/deliveryAgentRoutes");
const orderRoutes = require("./routes/order.Routes");
const customerRoutes = require("./routes/customer.Routes");
const userRoutes = require("./routes/user.Routes");
const analyticsRoutes = require("./routes/analytics.Routes");

const { connectDB } = require("./lib/db");



dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

const allowedOrigins = ["http://localhost:3000","http://localhost:8081","exp://192.168.29.154:8081"];

if(process.env.NODE_ENV !== "production") {
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error("Not allowed by CORS"));
        }
      },
      credentials: true, // Allow credentials (cookies, headers)
    })
  );
}



app.use(express.json({ limit: "5mb"})); //parse JSON request body
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/delivery", deliveryAgentRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/users", userRoutes);
app.use("/api/analytics", analyticsRoutes);

// app.get("/test/order", async (req, res) => {
//   const user = await UserModel.findOne({ email: "hiteshmourya2024@gmail.com" });
//   const newOrder =await OrderModel.create({
//     consumer: user._id,
//     agency: user.agency,
//     quantity: 51
//   })
//   await newOrder.save();
//   res.json(newOrder);
// });

app.listen(PORT,()=>{
    console.log(`Server running on port ${PORT}`)
    connectDB();
})