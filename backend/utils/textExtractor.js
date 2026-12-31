import path from "path";
import { createRequire } from "module";

export class ExtractError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = "ExtractError";
    this.statusCode = statusCode;
  }
}

const ALLOWED_EXTENSIONS = new Set([".pdf", ".txt", ".md"]);

const ALLOWED_MIME_BY_EXT = {
  ".pdf": new Set(["application/pdf"]),
  ".txt": new Set(["text/plain", "application/octet-stream"]),
  ".md": new Set([
    "text/markdown",
    "text/x-markdown",
    "text/plain",
    "application/octet-stream",
    "",
  ]),
};

const CANONICAL_MIME_BY_TYPE = {
  pdf: "application/pdf",
  txt: "text/plain",
  md: "text/markdown",
};

const normalizeMime = (mimetype) => {
  if (typeof mimetype !== "string") {
    return "";
  }
  return mimetype.split(";")[0].trim().toLowerCase();
};

const extractPdfContent = async (buffer) => {
  let mod;
  try {
    mod = await import("pdf-parse");
  } catch (importErr) {
    // Handle pdf-parse v1 ESM/CJS self-test issue or CJS fallback
    try {
      const require = createRequire(import.meta.url);
      const pdfParseV1 = require("pdf-parse/lib/pdf-parse.js");
      mod = { default: pdfParseV1 };
    } catch (requireErr) {
      if (
        importErr?.code === "ERR_MODULE_NOT_FOUND" ||
        requireErr?.code === "MODULE_NOT_FOUND"
      ) {
        throw new Error("pdf-parse dependency is not installed in backend.");
      }
      throw new ExtractError(
        400,
        "Unable to extract text from PDF. Ensure the file is a valid, unencrypted PDF."
      );
    }
  }

  try {
    // Copy into an unpooled plain Uint8Array (byteOffset === 0, exact byteLength,
    // standard Uint8Array constructor) so pdf.js never reads Node's 8 KB Buffer
    // slab pool or invokes Buffer's legacy constructor via value.constructor.
    const isolatedBytes = new Uint8Array(buffer.length);
    isolatedBytes.set(buffer);

    // Support pdf-parse v2 (PDFParse class)
    if (typeof mod?.PDFParse === "function") {
      const parser = new mod.PDFParse({ data: isolatedBytes });
      try {
        const result = await parser.getText();
        const pageCount =
          typeof result?.total === "number" && result.total > 0
            ? result.total
            : Array.isArray(result?.pages) && result.pages.length > 0
              ? result.pages.length
              : 1;
        return {
          text: typeof result?.text === "string" ? result.text : "",
          pageCount,
        };
      } finally {
        if (typeof parser.destroy === "function") {
          await parser.destroy().catch(() => {});
        }
      }
    }

    // Support pdf-parse v1 (function export)
    const fn =
      typeof mod?.default === "function"
        ? mod.default
        : typeof mod === "function"
          ? mod
          : null;

    if (fn) {
      const result = await fn(isolatedBytes);
      return {
        text: typeof result?.text === "string" ? result.text : "",
        pageCount:
          typeof result?.numpages === "number" && result.numpages > 0
            ? result.numpages
            : 1,
      };
    }

    throw new Error("Unsupported pdf-parse module export format.");
  } catch (err) {
    if (err instanceof ExtractError) {
      throw err;
    }
    throw new ExtractError(
      400,
      "Unable to extract text from PDF. Ensure the file is a valid, unencrypted PDF."
    );
  }
};

const extractUtf8Text = (buffer) => {
  if (buffer.includes(0)) {
    throw new ExtractError(400, "File is not valid UTF-8 text.");
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    throw new ExtractError(400, "File is not valid UTF-8 text.");
  }
};

export const extractDocumentData = async (file) => {
  if (!file) {
    throw new ExtractError(400, "A file is required.");
  }

  if (!Buffer.isBuffer(file.buffer) || file.size === 0 || file.buffer.length === 0) {
    throw new ExtractError(400, "Uploaded file is empty.");
  }

  const baseName = path.basename(file.originalname || "").trim();
  const ext = path.extname(baseName).toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new ExtractError(
      400,
      "Unsupported file type. Allowed: .pdf, .txt, .md"
    );
  }

  const normalizedMime = normalizeMime(file.mimetype);
  const allowedMimes = ALLOWED_MIME_BY_EXT[ext];
  if (!allowedMimes.has(normalizedMime)) {
    throw new ExtractError(
      400,
      "Unsupported file type. Allowed: .pdf, .txt, .md"
    );
  }

  const fileType = ext.slice(1); // "pdf" | "txt" | "md"
  let extractedText = "";
  let pageCount;

  if (fileType === "pdf") {
    const hasPdfHeader =
      file.buffer.length >= 5 &&
      file.buffer.subarray(0, 5).toString("ascii") === "%PDF-";
    if (!hasPdfHeader) {
      throw new ExtractError(
        400,
        "Unable to extract text from PDF. Ensure the file is a valid, unencrypted PDF."
      );
    }

    const pdfResult = await extractPdfContent(file.buffer);
    extractedText = pdfResult.text;
    pageCount = Math.max(1, Number(pdfResult.pageCount) || 1);
  } else {
    extractedText = extractUtf8Text(file.buffer);
  }

  const trimmedText = extractedText.trim();
  if (!trimmedText) {
    throw new ExtractError(400, "Document contains no extractable text.");
  }

  const wordCount = trimmedText.split(/\s+/).filter(Boolean).length;
  const charCount = extractedText.length;
  const safeName = baseName.slice(0, 255) || `untitled.${fileType}`;
  const storedMime =
    normalizedMime && normalizedMime !== "application/octet-stream"
      ? normalizedMime
      : CANONICAL_MIME_BY_TYPE[fileType];

  const metadata = {
    mimeType: storedMime,
    sizeBytes: file.buffer.length,
    wordCount,
    charCount,
    ...(pageCount !== undefined ? { pageCount } : {}),
  };

  return {
    name: safeName,
    fileType,
    extractedText,
    metadata,
  };
};
