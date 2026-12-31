import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { User } from "../models/User.js";

export const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || typeof authHeader !== "string") {
      return res.status(401).json({ message: "Authentication required." });
    }

    const parts = authHeader.split(" ");
    if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer" || !parts[1].trim()) {
      return res.status(401).json({ message: "Authentication required." });
    }

    const token = parts[1].trim();
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return res.status(500).json({ message: "Server authentication configuration error." });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, secret);
    } catch (err) {
      if (err?.name === "TokenExpiredError") {
        return res.status(401).json({ message: "Session expired. Please sign in again." });
      }
      return res.status(401).json({ message: "Invalid authentication token." });
    }

    if (!decoded || typeof decoded !== "object" || !mongoose.isValidObjectId(decoded.id)) {
      return res.status(401).json({ message: "Invalid authentication token." });
    }

    const user = await User.findById(decoded.id).select("_id name email createdAt updatedAt");
    if (!user) {
      return res.status(401).json({ message: "Authentication required." });
    }

    req.user = {
      id: user._id.toString(),
      _id: user._id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };

    return next();
  } catch (err) {
    return next(err);
  }
};

export default authMiddleware;
