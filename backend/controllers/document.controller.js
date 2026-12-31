import mongoose from "mongoose";
import { DocumentModel } from "../models/Document.js";
import { Conversation } from "../models/Conversation.js";
import { ExtractError, extractDocumentData } from "../utils/textExtractor.js";

const VALID_FILE_TYPES = new Set(["pdf", "txt", "md"]);

const CONTENT_TYPE_BY_FILE_TYPE = {
  pdf: "application/pdf",
  txt: "text/plain; charset=utf-8",
  md: "text/markdown; charset=utf-8",
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const buildContentDisposition = (name, fileType, download) => {
  const fallback = `document.${fileType || "bin"}`;
  const safeName =
    String(name || fallback)
      .replace(/[\r\n\x00-\x1f\x7f]/g, "")
      .trim() || fallback;

  const asciiName =
    safeName
      .replace(/[^\x20-\x7e]/g, "_")
      .replace(/["\\;]/g, "_")
      .trim() || fallback;

  const dispositionType = download ? "attachment" : "inline";
  return `${dispositionType}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`;
};

export const uploadDocument = async (req, res, next) => {
  try {
    const { name, fileType, extractedText, metadata } = await extractDocumentData(req.file);

    const created = await DocumentModel.create({
      owner: req.user.id,
      name,
      fileType,
      extractedText,
      fileData: req.file.buffer,
      metadata,
    });

    return res.status(201).json({
      success: true,
      document: {
        _id: created._id,
        owner: created.owner,
        name: created.name,
        fileType: created.fileType,
        metadata: created.metadata,
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
      },
    });
  } catch (err) {
    if (err instanceof ExtractError) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    if (err?.name === "ValidationError") {
      return res.status(400).json({ message: err.message });
    }
    return next(err);
  }
};

export const listDocuments = async (req, res, next) => {
  try {
    const filter = { owner: req.user.id };

    const rawFileType = typeof req.query?.fileType === "string" ? req.query.fileType.trim().toLowerCase() : "";
    if (rawFileType && rawFileType !== "all") {
      if (!VALID_FILE_TYPES.has(rawFileType)) {
        return res.status(400).json({
          message: "Invalid fileType filter. Allowed values: pdf, txt, md, all.",
        });
      }
      filter.fileType = rawFileType;
    }

    const rawSearch = typeof req.query?.search === "string" ? req.query.search.trim() : "";
    if (rawSearch) {
      filter.name = { $regex: escapeRegex(rawSearch), $options: "i" };
    }

    const documents = await DocumentModel.find(filter)
      .sort({ createdAt: -1 })
      .select("_id owner name fileType metadata createdAt updatedAt")
      .lean();

    return res.status(200).json({
      success: true,
      documents,
    });
  } catch (err) {
    return next(err);
  }
};

export const getDocumentById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid document ID." });
    }

    const document = await DocumentModel.findOne({
      _id: id,
      owner: req.user.id,
    })
      .select("_id owner name fileType metadata extractedText createdAt updatedAt")
      .lean();

    if (!document) {
      return res.status(404).json({ message: "Document not found." });
    }

    return res.status(200).json({
      success: true,
      document,
    });
  } catch (err) {
    return next(err);
  }
};

export const getDocumentFile = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid document ID." });
    }

    // Do NOT use .lean() so Mongoose returns a native Node Buffer for fileData
    const document = await DocumentModel.findOne({
      _id: id,
      owner: req.user.id,
    }).select("+fileData name fileType metadata");

    if (!document) {
      return res.status(404).json({ message: "Document not found." });
    }

    const raw = document.fileData;
    const buffer = Buffer.isBuffer(raw)
      ? raw
      : raw?.buffer
        ? Buffer.from(raw.buffer)
        : null;

    if (!buffer || buffer.length === 0) {
      return res.status(404).json({ message: "Document file binary is unavailable." });
    }

    const contentType =
      CONTENT_TYPE_BY_FILE_TYPE[document.fileType] ||
      document.metadata?.mimeType ||
      "application/octet-stream";

    const isDownload = req.query?.download === "true";

    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Length", String(buffer.length));
    res.setHeader(
      "Content-Disposition",
      buildContentDisposition(document.name, document.fileType, isDownload)
    );

    return res.status(200).send(buffer);
  } catch (err) {
    return next(err);
  }
};

export const deleteDocument = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid document ID." });
    }

    const document = await DocumentModel.findOne({
      _id: id,
      owner: req.user.id,
    }).select("_id");

    if (!document) {
      return res.status(404).json({ message: "Document not found." });
    }

    await Conversation.deleteMany({
      document: document._id,
      user: req.user.id,
    });

    await DocumentModel.deleteOne({
      _id: document._id,
      owner: req.user.id,
    });

    return res.status(200).json({
      success: true,
      message: "Document and related conversations deleted.",
    });
  } catch (err) {
    return next(err);
  }
};
