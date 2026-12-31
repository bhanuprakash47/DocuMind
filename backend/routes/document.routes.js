import express from "express";
import { authMiddleware } from "../middleware/auth.middleware.js";
import { uploadSingleFile } from "../middleware/upload.middleware.js";
import {
  uploadDocument,
  listDocuments,
  getDocumentById,
  getDocumentFile,
  deleteDocument,
} from "../controllers/document.controller.js";

const router = express.Router();

router.use(authMiddleware);

router.post("/", uploadSingleFile, uploadDocument);
router.get("/", listDocuments);
router.get("/:id", getDocumentById);
router.get("/:id/file", getDocumentFile);
router.delete("/:id", deleteDocument);

export default router;
