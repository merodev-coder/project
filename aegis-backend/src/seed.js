require("dotenv").config();
const mongoose = require("mongoose");
const User = require("./models/User.model");

const ADMIN_USER = {
  username: "admin",
  email: "admin@aegis-ai.com",
  password: "00000000",
  role: "admin",
};

async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Connected to MongoDB");

    const existing = await User.findOne({
      $or: [{ username: ADMIN_USER.username }, { email: ADMIN_USER.email }],
    });

    if (existing) {
      console.log("Admin user already exists — skipping seed.");
    } else {
      await User.create(ADMIN_USER);
      console.log(`Default admin created → username: "${ADMIN_USER.username}" / password: "${ADMIN_USER.password}"`);
    }

    await mongoose.disconnect();
    console.log("Done.");
    process.exit(0);
  } catch (err) {
    console.error("Seed failed:", err.message);
    process.exit(1);
  }
}

seed();
