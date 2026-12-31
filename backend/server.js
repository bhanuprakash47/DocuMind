import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";

import authRoutes from "./routes/auth.routes.js";
import documentRoutes from "./routes/document.routes.js";
import conversationRoutes from "./routes/conversation.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";

dotenv.config({ path: path.resolve(import.meta.dirname, ".env") });

const app = express();

app.use(express.json());
app.use(cors());

app.get("/health", (req, res) => {
  return res.status(200).json({ message: "Server is reachable." });
});

app.use("/api/auth", authRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api", conversationRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.use((req, res) => {
  return res.status(404).json({ message: "Route not found." });
});

// Express 5 global error-handling middleware
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        message: "File exceeds the 5 MB upload limit.",
        code: "LIMIT_FILE_SIZE",
      });
    }
    return res.status(400).json({
      message: err.message || "Invalid file upload.",
      code: err.code,
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ message: "Invalid JSON payload." });
  }

  if (err?.name === "ValidationError" || err?.name === "CastError") {
    return res.status(400).json({ message: err.message || "Invalid request data." });
  }

  if (err?.code === 11000) {
    return res.status(409).json({ message: "Resource already exists." });
  }

  if (
    typeof err?.statusCode === "number" &&
    err.statusCode >= 400 &&
    err.statusCode < 500
  ) {
    return res.status(err.statusCode).json({
      message: err.message || "Request failed.",
      ...(err.code ? { code: err.code } : {}),
    });
  }

  console.error("Unhandled server error:", err);
  return res.status(500).json({ message: "Internal server error." });
});

const PORT = process.env.PORT || 3000;

const initializeDBandServer = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URL);
    return app.listen(PORT, () => {
      console.log(`server running ${PORT}`);
    });
  } catch (err) {
    console.log("error in connecting db or starting server", err);
    process.exit(1);
  }
};

const isEntryPoint =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntryPoint) {
  initializeDBandServer();
}

export { app, initializeDBandServer };
export default app;
