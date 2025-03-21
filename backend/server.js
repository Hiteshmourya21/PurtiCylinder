const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("path");

const userRoutes = require("./routes/user.route");
const partnerRoutes = require("./routes/partner.route");
const adminRoutes = require("./routes/admin.route");
const brandRoutes = require("./routes/brand.route");
const categoryRoutes = require("./routes/category.route");
const mallRoutes = require("./routes/mall.route");
const searchRoutes = require("./routes/search.route");
const onboardingRoutes = require("./routes/onboardingroute.route");

const { connectDB } = require("./lib/db");
const { Brand } = require("./models/brand.model");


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


app.use("/api/v1/user", userRoutes);
app.use("/api/v1/partner", partnerRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/brand", brandRoutes);
app.use("/api/v1/category", categoryRoutes);
app.use("/api/v1/mall", mallRoutes);
app.use("/api/v1/search", searchRoutes);
app.use("/api/v1/onboarding", onboardingRoutes);


app.listen(PORT,()=>{
    console.log(`Server running on port ${PORT}`)
    connectDB();
})