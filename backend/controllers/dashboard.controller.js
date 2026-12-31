import mongoose from "mongoose";
import { DocumentModel } from "../models/Document.js";
import { Conversation } from "../models/Conversation.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const getDashboard = async (req, res, next) => {
  try {
    const ownerId = req.user.id;
    const ownerObjectId = new mongoose.Types.ObjectId(ownerId);
    const rawSearch =
      typeof req.query?.search === "string" ? req.query.search.trim() : "";

    const [docStats, recentUploads, chatStats, recentChats, modelBreakdown] =
      await Promise.all([
        DocumentModel.aggregate([
          { $match: { owner: ownerObjectId } },
          {
            $group: {
              _id: "$fileType",
              count: { $sum: 1 },
              sizeBytes: { $sum: { $ifNull: ["$metadata.sizeBytes", 0] } },
            },
          },
        ]),
        DocumentModel.find({ owner: ownerId })
          .sort({ createdAt: -1 })
          .limit(5)
          .select("_id name fileType metadata createdAt")
          .lean(),
        Conversation.aggregate([
          { $match: { user: ownerObjectId } },
          {
            $group: {
              _id: null,
              totalChats: { $sum: 1 },
              avgResponseTimeMs: { $avg: "$responseTimeMs" },
              totalTokens: { $sum: { $ifNull: ["$tokensUsed", 0] } },
            },
          },
        ]),
        Conversation.find({ user: ownerId })
          .sort({ createdAt: -1 })
          .limit(5)
          .populate("document", "_id name fileType")
          .lean(),
        Conversation.aggregate([
          { $match: { user: ownerObjectId } },
          {
            $group: {
              _id: { $ifNull: ["$model", "unknown"] },
              totalTokens: { $sum: { $ifNull: ["$tokensUsed", 0] } },
              requestCount: { $sum: 1 },
            },
          },
          { $sort: { totalTokens: -1, requestCount: -1 } },
          {
            $project: {
              _id: 0,
              model: "$_id",
              totalTokens: 1,
              requestCount: 1,
            },
          },
        ]),
      ]);

    const fileTypeBreakdown = { pdf: 0, txt: 0, md: 0 };
    let totalDocuments = 0;
    let totalSizeBytes = 0;

    for (const row of docStats) {
      const count = Number(row.count) || 0;
      const sizeBytes = Number(row.sizeBytes) || 0;
      totalDocuments += count;
      totalSizeBytes += sizeBytes;
      if (row._id === "pdf" || row._id === "txt" || row._id === "md") {
        fileTypeBreakdown[row._id] = count;
      }
    }

    const chatSummaryRow = chatStats[0] || {};
    const totalChats = Number(chatSummaryRow.totalChats) || 0;
    const avgResponseTimeMs = Math.round(
      Number(chatSummaryRow.avgResponseTimeMs) || 0
    );
    const totalTokens = Number(chatSummaryRow.totalTokens) || 0;

    let searchResults = [];
    if (rawSearch) {
      const regex = new RegExp(escapeRegex(rawSearch), "i");
      const [matchedDocs, matchedChats] = await Promise.all([
        DocumentModel.find({ owner: ownerId, name: regex })
          .sort({ createdAt: -1 })
          .limit(10)
          .select("_id name fileType metadata createdAt")
          .lean(),
        Conversation.find({
          user: ownerId,
          $or: [{ question: regex }, { answer: regex }],
        })
          .sort({ createdAt: -1 })
          .limit(10)
          .populate("document", "_id name fileType")
          .lean(),
      ]);

      const docItems = matchedDocs.map((doc) => ({
        type: "document",
        id: String(doc._id),
        title: doc.name,
        subtitle: `${String(doc.fileType || "").toUpperCase()} · ${doc.metadata?.wordCount ?? 0} words`,
        createdAt: doc.createdAt,
      }));

      const chatItems = matchedChats.map((chat) => ({
        type: "chat",
        id: String(chat._id),
        ...(chat.document?._id ? { documentId: String(chat.document._id) } : {}),
        title: chat.question,
        subtitle: chat.document?.name
          ? `Chat on ${chat.document.name}`
          : "Document chat",
        createdAt: chat.createdAt,
      }));

      searchResults = [...docItems, ...chatItems].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }

    return res.status(200).json({
      success: true,
      documentsSummary: {
        totalDocuments,
        totalSizeBytes,
        fileTypeBreakdown,
        recentUploads,
      },
      chatSummary: {
        totalChats,
        avgResponseTimeMs,
        recentChats,
      },
      tokenSummary: {
        totalTokens,
        modelBreakdown,
      },
      searchResults,
    });
  } catch (err) {
    return next(err);
  }
};
