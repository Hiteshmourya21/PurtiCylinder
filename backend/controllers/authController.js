const User = require("../models/User.model");
const Agency = require("../models/Agency.model");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
require("dotenv").config();

// Generate JWT Token
const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role, agency: user.agency },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

function initializeInventory(cylinderTypes) {
  const inventory = {};
  cylinderTypes.forEach(type => {
    inventory[type] = 0;
  });
  return inventory;
}

function initializePrices(cylinderTypes) {
  const prices = {};
  cylinderTypes.forEach(type => {
    prices[type] = 0; // default price to 0
  });
  return prices;
}

const registerAgency = async (req, res) => {
  try {
    const { agencyName, adminName, adminEmail, adminPassword, phone, cylinderTypes } = req.body;

    if (!cylinderTypes || cylinderTypes.length === 0) {
      return res.status(400).json({ message: "Cylinder types are required" });
    }

    // Check if agency already exists
    const agencyExists = await Agency.findOne({ name: agencyName });
    if (agencyExists) {
      return res.status(400).json({ message: "Agency name already exists" });
    }

    // Check if email is already taken
    const userExists = await User.findOne({ email: adminEmail });
    if (userExists) {
      return res.status(400).json({ message: "Email already in use" });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(adminPassword, 10);

    // Create Agency
    const agency = await Agency.create({ name: agencyName, cylinderTypes });

    const filled = initializeInventory(agency.cylinderTypes);
    const empty = initializeInventory(agency.cylinderTypes);
    const prices = initializePrices(agency.cylinderTypes);

    // Create Admin User
    const adminUser = await User.create({
      name: adminName,
      email: adminEmail,
      password: hashedPassword,
      phone,
      role: "admin",
      agency: agency._id,
      inventory: {
        filled,
        empty,
        lastUpdated: new Date()
      },
      cylinderPrices: prices
    });

    // Set agency owner
    agency.owner = adminUser._id;
    await agency.save();

    res.status(201).json({
      message: "Agency and Admin created successfully",
      agency,
      adminUser,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
};

const register = async (req, res) => {
  try {
    const { name, email, password, phone, role, agencyId, customPrices } = req.body;

    // Check if user exists
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Check if agency exists
    const agency = await Agency.findById(agencyId);
    if (!agency) {
      return res.status(404).json({ message: "Agency not found" });
    }

    const filled = initializeInventory(agency.cylinderTypes);
    const empty = initializeInventory(agency.cylinderTypes);
    
    // Initialize cylinder prices with either custom prices or defaults
    let cylinderPrices = {};
    if (customPrices && Object.keys(customPrices).length > 0) {
      cylinderPrices = customPrices;
    } else {
      cylinderPrices = initializePrices(agency.cylinderTypes);
    }

    // Create user
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      phone,
      role,
      agency: agencyId,
      inventory: {
        filled,
        empty,
        lastUpdated: new Date()
      },
      cylinderPrices
    });

    res.status(201).json({ 
      message: "User registered successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Check user existence
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    // Validate password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    // Generate Token
    const token = generateToken(user);

    res.cookie("token", token, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

    res.json({ 
      message: "Login successful", 
      token, 
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        cylinderPrices: user.cylinderPrices,
        credit: user.credit
      } 
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
};

const logout = (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
  });
  res.json({ message: "Logged out successfully" });
};

const me = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password").populate("agency");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
};

module.exports = { registerAgency, register, login, logout, me };

// const User = require("../models/User.model");
// const Agency = require("../models/Agency.model");
// const jwt = require("jsonwebtoken");
// const bcrypt = require("bcryptjs");
// require("dotenv").config();

// // Generate JWT Token
// const generateToken = (user) => {
//   return jwt.sign(
//     { id: user._id, role: user.role, agency: user.agency },
//     process.env.JWT_SECRET,
//     { expiresIn: "7d" }
//   );
// };

// function initializeInventory(cylinderTypes) {
//   const inventory = {};
//   cylinderTypes.forEach(type => {
//     inventory[type] = 0;
//   });
//   return inventory;
// }


// // @desc Register a new agency (and create an admin user)
// // @route POST /api/auth/register-agency
// const registerAgency = async (req, res) => {
//   try {
//     const { agencyName, adminName, adminEmail, adminPassword, phone, cylinderTypes } = req.body;

//     if(!cylinderTypes || cylinderTypes.length === 0) {
//       return res.status(400).json({ message: "Cylinder types are required" });
//     }

//     // Check if agency already exists
//     const agencyExists = await Agency.findOne({ name: agencyName });
//     if (agencyExists) {
//       return res.status(400).json({ message: "Agency name already exists" });
//     }

//     // Check if email is already taken
//     const userExists = await User.findOne({ email: adminEmail });
//     if (userExists) {
//       return res.status(400).json({ message: "Email already in use" });
//     }

//     // Hash password
//     const hashedPassword = await bcrypt.hash(adminPassword, 10);

//     // Create Agency
//     const agency = await Agency.create({ name: agencyName , cylinderTypes });

//     const filled = initializeInventory(agency.cylinderTypes);
//     const empty = initializeInventory(agency.cylinderTypes);
//     // Create Admin User
//     const adminUser = await User.create({
//       name: adminName,
//       email: adminEmail,
//       password: hashedPassword,
//       phone,
//       role: "admin",
//       agency: agency._id,
//       inventory: {
//         filled,
//         empty,
//         lastUpdated: new Date()
//       },
//     });

//     // Set agency owner
//     agency.owner = adminUser._id;
//     await agency.save();
    
//     res.status(201).json({
//       message: "Agency and Admin created successfully",
//       agency,
//       adminUser,
//     });
//   } catch (error) {
//     res.status(500).json({ message: "Server error", error });
//   }
// };

// // @desc Register a new user
// // @route POST /api/auth/register
// const register = async (req, res) => {
//   try {
//     const { name, email, password, phone, role, agencyId } = req.body;

//     // Check if user exists
//     const userExists = await User.findOne({ email });
//     if (userExists) {
//       return res.status(400).json({ message: "User already exists" });
//     }

//     const hashedPassword = await bcrypt.hash(password, 10);
//     // Check if agency exists
//     const agency = await Agency.findById(agencyId);
//     if (!agency) {
//       return res.status(404).json({ message: "Agency not found" });
//     }

//     const filled = initializeInventory(agency.cylinderTypes);
//     const empty = initializeInventory(agency.cylinderTypes);
//     // Hash password

//     // Create user
//     const user = await User.create({
//       name,
//       email,
//       password: hashedPassword,
//       phone,
//       role,
//       agency: agencyId,
//       inventory: {
//         filled,
//         empty,
//         lastUpdated: new Date()
//       },
//     });

//     res.status(201).json({ message: "User registered successfully"  });
//   } catch (error) {
//     res.status(500).json({ message: "Server error", error });
//   }
// };

// // @desc Login user
// // @route POST /api/auth/login
// const login = async (req, res) => {
//   try {
//     const { email, password } = req.body;
    
//     // Check user existence
//     const user = await User.findOne({ email });
//     if (!user) {
//       return res.status(401).json({ message: "Invalid credentials" });
//     }

//     // Validate password
//     const isMatch = await bcrypt.compare(password, user.password);
//     if (!isMatch) {
//       return res.status(401).json({ message: "Invalid credentials" });
//     }

//     // Generate Token
//     const token = generateToken(user);

//     res.cookie("token", token, {
//       httpOnly: true,
//       secure: process.env.NODE_ENV === "production",
//       sameSite: "strict",
//       maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
//     });

//     res.json({ message: "Login successful", token, user });
//   } catch (error) {
//     res.status(500).json({ message: "Server error", error });
//   }
// };

// // @desc Logout user
// // @route POST /api/auth/logout
// const logout = (req, res) => {
//   res.cookie("token", "", { httpOnly: true, expires: new Date(0) });
//   res.json({ message: "Logged out successfully" });
// };

// const me =  async (req, res) => {
//     try {
//       const user = await User.findById(req.user.id).select("-password").populate("agency");
//       if (!user) {
//         return res.status(404).json({ message: "User not found" });
//       }
//       res.json(user);
//     } catch (error) {
//       res.status(500).json({ message: "Server error", error });
//     }
//   };

// module.exports = { registerAgency, register, login, logout,me };
