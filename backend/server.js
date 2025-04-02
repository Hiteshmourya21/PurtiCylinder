const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("path");

const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const deliveryAgentRoutes = require("./routes/deliveryAgentRoutes");
const { connectDB } = require("./lib/db");


dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

const allowedOrigins = ["http://localhost:3000"];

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

app.listen(PORT,()=>{
    console.log(`Server running on port ${PORT}`)
    connectDB();
})