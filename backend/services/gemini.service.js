import { GoogleGenAI } from "@google/genai";

const MAX_CONTEXT_CHARS = 400_000;

const SYSTEM_INSTRUCTION =
  "You are DocuMind, an accurate AI knowledge base assistant. Answer the user's question clearly and faithfully using the provided document content. Format your response with clean Markdown when helpful. If the document does not contain enough information to answer the question, state that clearly instead of guessing.";

export class GeminiServiceError extends Error {
  constructor(statusCode, message, code) {
    super(message);
    this.name = "GeminiServiceError";
    this.statusCode = statusCode;
    if (code) {
      this.code = code;
    }
  }
}

export const getModelForThinking = (thinking) => {
  if (thinking) {
    return process.env.GEMINI_PRO_MODEL?.trim() || "gemini-3.1-pro-preview";
  }
  return process.env.GEMINI_FAST_MODEL?.trim() || "gemini-3.1-flash-lite";
};

const isRateLimitError = (err) => {
  const status = Number(err?.status ?? err?.statusCode ?? err?.code);
  const codeStr = String(err?.code ?? err?.error?.status ?? "").toUpperCase();
  const msg = String(err?.message ?? "");
  return (
    status === 429 ||
    codeStr === "RESOURCE_EXHAUSTED" ||
    /\b429\b|RESOURCE_EXHAUSTED|rate[- ]?limit|quota/i.test(msg)
  );
};

export const askGeminiAboutDocument = async ({
  documentName,
  fileType,
  extractedText,
  question,
  history = [],
  thinking = false,
  aiClient,
}) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!aiClient && !apiKey) {
    throw new GeminiServiceError(
      503,
      "AI service is not configured. Missing GEMINI_API_KEY.",
      "AI_NOT_CONFIGURED"
    );
  }

  const model = getModelForThinking(Boolean(thinking));
  const rawText = typeof extractedText === "string" ? extractedText : "";
  const contextText =
    rawText.length > MAX_CONTEXT_CHARS
      ? `${rawText.slice(0, MAX_CONTEXT_CHARS)}\n\n[Note: Document content truncated at ${MAX_CONTEXT_CHARS.toLocaleString("en-US")} characters.]`
      : rawText;

  const historyContents = history.flatMap(({ question: previousQuestion, answer }) => [
    {
      role: "user",
      parts: [{ text: previousQuestion }],
    },
    {
      role: "model",
      parts: [{ text: answer }],
    },
  ]);

  const currentPrompt = [
    `Document Name: ${documentName || "Untitled"}`,
    `Document Type: ${fileType || "unknown"}`,
    "",
    "--- Document Content ---",
    contextText,
    "--- End Document Content ---",
    "",
    `Question: ${question}`,
  ].join("\n");
  const contents = [
    ...historyContents,
    {
      role: "user",
      parts: [{ text: currentPrompt }],
    },
  ];

  const client = aiClient || new GoogleGenAI({ apiKey });

  try {
    const response = await client.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
      },
    });

    const answer = typeof response?.text === "string" ? response.text.trim() : "";
    if (!answer) {
      throw new GeminiServiceError(
        502,
        "AI service failed to generate an answer. Please try again.",
        "EMPTY_AI_RESPONSE"
      );
    }

    const tokensUsed = Number(response?.usageMetadata?.totalTokenCount ?? 0) || 0;

    return {
      answer,
      model,
      tokensUsed,
    };
  } catch (err) {
    if (err instanceof GeminiServiceError) {
      throw err;
    }

    if (isRateLimitError(err)) {
      throw new GeminiServiceError(
        429,
        "Gemini API rate limit or quota exceeded. Please wait and try again.",
        "RATE_LIMIT_EXCEEDED"
      );
    }

    throw new GeminiServiceError(
      502,
      "AI service failed to generate an answer. Please try again.",
      "AI_UPSTREAM_ERROR"
    );
  }
};
