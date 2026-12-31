import mongoose from "mongoose";
import { DocumentModel } from "../models/Document.js";
import { Conversation } from "../models/Conversation.js";
import {
  GeminiServiceError,
  askGeminiAboutDocument,
} from "../services/gemini.service.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const askQuestion = async (req, res, next) => {
  try {
    const { documentId, question, thinking = false } = req.body ?? {};

    if (!documentId || !mongoose.isValidObjectId(documentId)) {
      return res.status(400).json({ message: "Valid documentId is required." });
    }

    const trimmedQuestion = typeof question === "string" ? question.trim() : "";
    if (!trimmedQuestion) {
      return res.status(400).json({ message: "Question is required." });
    }

    if (trimmedQuestion.length > 2000) {
      return res
        .status(400)
        .json({ message: "Question cannot exceed 2000 characters." });
    }

    const document = await DocumentModel.findOne({
      _id: documentId,
      owner: req.user.id,
    }).select("+extractedText name fileType");

    if (!document) {
      return res.status(404).json({ message: "Document not found." });
    }

    const history = await Conversation.find({
      user: req.user.id,
      document: document._id,
    })
      .sort({ createdAt: 1, _id: 1 })
      .select("question answer")
      .lean();

    const startedAt = Date.now();
    const aiResult = await askGeminiAboutDocument({
      documentName: document.name,
      fileType: document.fileType,
      extractedText: document.extractedText,
      question: trimmedQuestion,
      history,
      thinking: Boolean(thinking),
    });
    const responseTimeMs = Math.max(0, Date.now() - startedAt);

    const created = await Conversation.create({
      user: req.user.id,
      document: document._id,
      question: trimmedQuestion,
      answer: aiResult.answer,
      model: aiResult.model,
      responseTimeMs,
      tokensUsed: aiResult.tokensUsed,
    });

    const conversation = await Conversation.findById(created._id)
      .populate("document", "_id name fileType")
      .lean();

    return res.status(201).json({
      success: true,
      conversation,
    });
  } catch (err) {
    if (err instanceof GeminiServiceError) {
      return res.status(err.statusCode).json({
        message: err.message,
        ...(err.code ? { code: err.code } : {}),
      });
    }
    return next(err);
  }
};

export const getHistory = async (req, res, next) => {
  try {
    const filter = { user: req.user.id };

    const rawDocId =
      typeof req.query?.documentId === "string" ? req.query.documentId.trim() : "";
    if (rawDocId) {
      if (!mongoose.isValidObjectId(rawDocId)) {
        return res.status(400).json({ message: "Invalid documentId filter." });
      }
      filter.document = rawDocId;
    }

    const rawModel =
      typeof req.query?.model === "string" ? req.query.model.trim() : "";
    if (rawModel && rawModel.toLowerCase() !== "all") {
      filter.model = { $regex: escapeRegex(rawModel), $options: "i" };
    }

    const rawSearch =
      typeof req.query?.search === "string" ? req.query.search.trim() : "";
    if (rawSearch) {
      const regex = new RegExp(escapeRegex(rawSearch), "i");
      const matchingDocs = await DocumentModel.find({
        owner: req.user.id,
        name: regex,
      })
        .select("_id")
        .lean();

      const matchingDocIds = matchingDocs.map((d) => d._id);
      const orClauses = [{ question: regex }, { answer: regex }];
      if (matchingDocIds.length > 0) {
        orClauses.push({ document: { $in: matchingDocIds } });
      }
      filter.$or = orClauses;
    }

    const parsedLimit = Number.parseInt(String(req.query?.limit ?? "50"), 10);
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(100, Math.max(1, parsedLimit))
      : 50;

    const conversations = await Conversation.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate("document", "_id name fileType")
      .lean();

    return res.status(200).json({
      success: true,
      conversations,
    });
  } catch (err) {
    return next(err);
  }
};

export const getHistoryById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid conversation ID." });
    }

    const conversation = await Conversation.findOne({
      _id: id,
      user: req.user.id,
    })
      .populate("document", "_id name fileType")
      .lean();

    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found." });
    }

    return res.status(200).json({
      success: true,
      conversation,
    });
  } catch (err) {
    return next(err);
  }
};
