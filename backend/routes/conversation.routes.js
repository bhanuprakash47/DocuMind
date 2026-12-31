import express from "express";
import { authMiddleware } from "../middleware/auth.middleware.js";
import {
  askQuestion,
  getHistory,
  getHistoryById,
} from "../controllers/conversation.controller.js";

const router = express.Router();

router.post("/ask", authMiddleware, askQuestion);
router.get("/history", authMiddleware, getHistory);
router.get("/history/:id", authMiddleware, getHistoryById);

export default router;
