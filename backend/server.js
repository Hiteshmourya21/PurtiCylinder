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

const connectDB = require("./lib/db");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

<<<<<<< Updated upstream
app.use(cors({
  origin: (origin, callback) => {
    const allowedOrigins = [
      "https://purti.mallyatra.com", 
      "https://purti-cylinder.vercel.app",
      "https://purti-cylinder-ogfc2xtbg-hiteshmourya21s-projects.vercel.app",// Web app
      "exp://127.0.0.1:19000",               // Expo Go
      "http://localhost:19006", 
      "http://localhost:8081",
      "http://localhost:3000",                // Expo web
      "http://192.168.1.X:19006",            // LAN IP (Expo client on device)
      "exp://172.18.217.64:8081",
      undefined                              // Allow mobile apps with no Origin
    ];
    if (allowedOrigins.includes(origin) || !origin) {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
}));
=======
app.use(
  cors({
    origin: (origin, callback) => {
      const allowedOrigins = [
        "https://purti.mallyatra.com",
        "https://purti-cylinder.vercel.app",
        "https://purti-cylinder-ogfc2xtbg-hiteshmourya21s-projects.vercel.app", // Web app
        "http://localhost:3000",
        "exp://127.0.0.1:19000", // Expo Go
        "http://localhost:19006", // Expo web
        "http://192.168.1.X:19006", // LAN IP (Expo client on device)
        undefined, // Allow mobile apps with no Origin
      ];
      if (allowedOrigins.includes(origin) || !origin) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  })
);
>>>>>>> Stashed changes

app.use(express.json({ limit: "5mb" })); //parse JSON request body
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/delivery", deliveryAgentRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/users", userRoutes);
app.use("/api/analytics", analyticsRoutes);

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  connectDB();
});
