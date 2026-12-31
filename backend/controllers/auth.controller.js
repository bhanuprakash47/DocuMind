import jwt from "jsonwebtoken";
import bcryptjs from "bcryptjs";
import { User } from "../models/User.js";

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

const formatValidationError = (err) => {
  if (!err?.errors) {
    return err?.message || "Invalid input.";
  }
  const messages = Object.values(err.errors)
    .map((item) => item?.message)
    .filter(Boolean);
  return messages.length > 0 ? messages.join(" ") : "Invalid input.";
};

const register = async (req, res) => {
  try {
    const rawName = req.body?.name;
    const rawEmail = req.body?.email;
    const password = req.body?.password;

    const name = typeof rawName === "string" ? rawName.trim() : "";
    const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";

    if (!name || !email || typeof password !== "string" || !password) {
      return res.status(400).json({ message: "Name, email, and password are required." });
    }

    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({ message: "Name must be between 2 and 100 characters." });
    }

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ message: "Please provide a valid email address." });
    }

    if (password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters." });
    }

    const existingUser = await User.findOne({ email }).select("_id");
    if (existingUser) {
      return res.status(409).json({ message: "User already exists." });
    }

    const saltRounds = Number(process.env.SALT_ROUNDS) || 12;
    const hashedPassword = await bcryptjs.hash(password, saltRounds);

    const savedUser = await User.create({
      name,
      email,
      password: hashedPassword,
    });

    return res.status(201).json({
      success: true,
      user: {
        _id: savedUser._id,
        name: savedUser.name,
        email: savedUser.email,
        createdAt: savedUser.createdAt,
        updatedAt: savedUser.updatedAt,
      },
    });
  } catch (err) {
    if (err?.name === "ValidationError") {
      return res.status(400).json({ message: formatValidationError(err) });
    }
    if (err?.code === 11000) {
      return res.status(409).json({ message: "User already exists." });
    }
    return res.status(500).json({ message: "Unable to register user." });
  }
};

const login = async (req, res) => {
  try {
    const rawEmail = req.body?.email;
    const password = req.body?.password;

    const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";

    if (!email || typeof password !== "string" || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const isPasswordCorrect = await bcryptjs.compare(password, user.password);
    if (!isPasswordCorrect) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return res.status(500).json({ message: "Server authentication configuration error." });
    }

    const token = jwt.sign({ id: user._id.toString() }, secret, { expiresIn: "1d" });

    return res.status(200).json({
      success: true,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch {
    return res.status(500).json({ message: "Unable to sign in." });
  }
};

const getMe = async (req, res) => {
  if (!req.user?._id) {
    return res.status(401).json({ message: "Authentication required." });
  }

  return res.status(200).json({
    success: true,
    user: {
      _id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      createdAt: req.user.createdAt,
    },
  });
};

export { register, login, getMe };
