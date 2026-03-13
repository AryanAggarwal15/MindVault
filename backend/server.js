// 📄 backend/server.js
import dotenv from "dotenv";
dotenv.config(); // ✅ must be at very top

import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import authRoutes from "./auth/auth.routes.js";
import contentRoutes from "./content/content.routes.js";

const app = express();

// Middleware
app.use(express.json());
app.use(cors());

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/content", contentRoutes);

// Root route
app.get("/", (req, res) => {
  res.send("API is running ✅");
});

// Server + Mongo setup
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  console.error("❌ MONGO_URI is missing in .env file!");
  process.exit(1);
}

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log("✅ MongoDB connected");
    app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error("❌ MongoDB connection failed:", err.message);
    process.exit(1);
  });
