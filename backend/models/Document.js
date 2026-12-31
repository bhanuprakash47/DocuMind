import mongoose from "mongoose";

const { Schema } = mongoose;

const metadataSchema = new Schema(
  {
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    pageCount: { type: Number, min: 1 },
    wordCount: { type: Number, required: true, default: 0 },
    charCount: { type: Number, required: true, default: 0 },
  },
  { _id: false }
);

const documentSchema = new Schema(
  {
    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    fileType: {
      type: String,
      enum: ["pdf", "txt", "md"],
      required: true,
    },
    extractedText: {
      type: String,
      required: true,
      select: false,
    },
    fileData: {
      type: Buffer,
      required: true,
      select: false,
    },
    metadata: {
      type: metadataSchema,
      required: true,
    },
  },
  { timestamps: true }
);

documentSchema.index({ owner: 1, createdAt: -1 });
documentSchema.index({ owner: 1, fileType: 1 });
documentSchema.index({ name: "text", extractedText: "text" });

export const DocumentModel = mongoose.model("Document", documentSchema);