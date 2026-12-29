import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User reference is required"],
    },
    document: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document",
      required: [true, "Document reference is required"],
    },
    question: {
      type: String,
      required: [true, "Question is required"],
      trim: true,
      maxlength: [2000, "Question cannot exceed 2000 characters"],
    },
    answer: {
      type: String,
      required: [true, "AI response is required"],
      trim: true,
    },
    // Optional metadata for dashboard metrics & debugging
    model: {
      type: String,
      trim: true, // e.g., saved from your env config
    },
    responseTimeMs: {
      type: Number,
      min: 0,
    },
    tokensUsed: {
      type: Number,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Fast owner-scoped history listing (newest first)
conversationSchema.index({ user: 1, createdAt: -1 });

// Fast per-document filtering (chat panel & GET /history?documentId=...)
conversationSchema.index({ user: 1, document: 1, createdAt: -1 });

// Owner-scoped full-text search across questions and AI answers
conversationSchema.index({ user: 1, question: "text", answer: "text" });

export const Conversation = mongoose.model("Conversation", conversationSchema);