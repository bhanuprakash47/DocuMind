# Architecture — DocuMind AI Knowledge Base Assistant

DocuMind is a full-stack document knowledge base and AI question-answering platform built with a **React 19 + TypeScript + Tailwind CSS v4** SPA frontend (no Redux) and a **Node.js ESM + Express 5 + MongoDB/Mongoose 9 + `@google/genai`** backend (no LangChain).

---

## 1. High-Level System Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ Frontend SPA (React 19 + TypeScript + Vite + Tailwind CSS v4)           │
│                                                                         │
│  AuthContext (js-cookie) ──▶ Axios Client (JWT Request + 401 Handler)   │
│  AppShell (Header + Sidebar) ──▶ Dashboard | Documents | Detail | Chat  │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ HTTP locally / HTTPS in production
                                     │ REST JSON & Binary Blobs
                                     │ Authorization: Bearer <JWT>
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ Backend API (Node.js ESM + Express 5)                                   │
│                                                                         │
│  authMiddleware (JWT verify + User lookup)                              │
│  uploadSingleFile (Multer memoryStorage, 5 MB limit)                    │
│  Controllers: auth | document | conversation | dashboard                │
│  Utilities & Services: textExtractor.js | gemini.service.js             │
└──────────────┬────────────────────────────────────────┬─────────────────┘
               │ Mongoose 9                             │ @google/genai
               ▼                                        ▼
┌──────────────────────────────┐        ┌─────────────────────────────────┐
│ MongoDB                      │        │ Google Gemini API               │
│  - users                     │        │  - Thinking OFF: flash-lite     │
│  - documents (Option B2:     │        │  - Thinking ON:  pro            │
│    metadata + extractedText  │        │  - Usage tokens & 429 handling  │
│    + fileData Buffer)        │        └─────────────────────────────────┘
│  - conversations             │
└──────────────────────────────┘
```

---

## 2. Repository Structure

### Backend (`backend/`)
- `server.js` — Loads `backend/.env` via `import.meta.dirname`, registers `express.json()`, `cors()`, `GET /health`, mounts `/api/auth`, `/api/documents`, `/api` (`conversationRoutes`), `/api/dashboard`, and attaches JSON 404 and Express 5 global error-handling middleware (`MulterError`, `SyntaxError`, Mongoose `ValidationError`/`CastError`, duplicate key `11000`).
- `models/`:
  - `User.js` — User account schema (`name`, `email`, `password` with `select: false`).
  - `Document.js` — `DocumentModel` with Option B2 `fileData: Buffer` (`select: false`), `extractedText` (`select: false`), and `metadata`.
  - `Conversation.js` — Q&A records linking `user`, `document`, `question`, `answer`, `model`, `responseTimeMs`, and `tokensUsed`.
- `middleware/`:
  - `auth.middleware.js` — Extracts and verifies `Authorization: Bearer <token>`, checks user existence in MongoDB, populates `req.user`, returns `401` on missing/invalid/expired JWTs.
  - `upload.middleware.js` — Configures `multer.memoryStorage()` (`limits: { fileSize: 5 * 1024 * 1024, files: 1 }`) and translates `LIMIT_FILE_SIZE` directly into HTTP `413`.
- `utils/textExtractor.js` — Validates extension (`.pdf`, `.txt`, `.md`), MIME type, non-empty buffer, `%PDF-` magic header, and strict UTF-8 encoding (`TextDecoder("utf-8", { fatal: true })`); extracts PDF text and `pageCount` via `pdf-parse`; computes `wordCount` and `charCount`.
- `services/gemini.service.js` — Direct `@google/genai` client (`GoogleGenAI`) using `process.env.GEMINI_API_KEY`, mapping `thinking` to `gemini-3.1-flash-lite` or `gemini-3.1-pro-preview` by default (configurable via `GEMINI_FAST_MODEL` / `GEMINI_PRO_MODEL`; Pro requires a paid API tier), limiting document context to `400,000` characters, sending prior exchanges as chronological `user`/`model` turns, extracting `usageMetadata.totalTokenCount`, and normalizing `429`/`RESOURCE_EXHAUSTED` quota errors.
- `controllers/conversation.controller.js` — `POST /api/ask` first verifies document ownership, then loads all earlier exchanges scoped to that user and document in chronological order. The current UI treats each user/document pair as one chat thread; the resulting AI response is saved as the next exchange.
- `controllers/` & `routes/` — Clean separation across `auth`, `document`, `conversation`, and `dashboard`.

### Frontend (`frontend/src/`)
- `api/client.ts` — Axios instance (`VITE_API_URL ?? "http://localhost:3000/api"`) with JWT request interceptor and global `401` response interceptor (including JSON-in-`Blob` parsing for file preview/download endpoints).
- `context/AuthContext.tsx` — Holds `{ token, user, isLoadingUser, sessionNotice, setSession, logout, clearSessionNotice }`, hydrates `/auth/me` on boot, and registers the global `401` unauthorized callback.
- `types/api.ts` — Shared TypeScript interfaces for API payloads and `extractApiErrorMessage()`.
- `components/`:
  - `AppShell.tsx`, `Header.tsx`, `Sidebar.tsx` — Responsive persistent desktop sidebar + mobile drawer + route-aware sticky header.
  - `AuthLayout.tsx`, `FormField.tsx` — Accessible auth form primitives.
- `pages/`:
  - `LoginPage.tsx`, `SignupPage.tsx`
  - `DashboardPage.tsx` — Aggregated document, chat, and token metrics + unified search.
  - `DocumentsPage.tsx` — Drag-and-drop upload, search, type filter, download, and delete.
  - `DocumentDetailPage.tsx` — Metadata header, inline PDF `<iframe>` via authenticated blob URL, Markdown rendering (`react-markdown`), and plain-text viewer.
  - `ChatPage.tsx` — Supports `/chat` and `/chat/:id` (resolving either `documentId` or `conversationId`), Thinking toggle, Markdown answers, and `429` retry banner.
  - `HistoryPage.tsx` — Searchable/filterable archive linking back to documents and highlighted chat exchanges.

---

## 3. Database Design (MongoDB + Mongoose 9)

### `User` (`users`)
| Field | Type / Constraints | Notes |
| :--- | :--- | :--- |
| `name` | `String`, required, trimmed, `2..100` chars | Display name |
| `email` | `String`, required, `unique: true`, lowercase, trimmed, regex `/^\S+@\S+\.\S+$/` | Unique login identifier |
| `password` | `String`, required, `minlength: 8`, `select: false` | `bcryptjs` hash (`SALT_ROUNDS`, default `12`) |
| `timestamps` | `createdAt`, `updatedAt` | Automatic |

### `DocumentModel` (`documents`)
| Field | Type / Constraints | Notes |
| :--- | :--- | :--- |
| `owner` | `ObjectId` ref `User`, required | Strict owner scoping |
| `name` | `String`, required, trimmed, max `255` | Sanitized `path.basename` |
| `fileType` | `String`, enum `["pdf", "txt", "md"]`, required | Normalized from extension |
| `extractedText` | `String`, required, `select: false` | Excluded from list/dashboard queries |
| `fileData` | `Buffer`, required, `select: false` | **Option B2** binary payload (<= 5 MB) |
| `metadata` | Subdocument (`_id: false`), required | `{ mimeType, sizeBytes, pageCount?, wordCount, charCount }` |
| `timestamps` | `createdAt`, `updatedAt` | Automatic |

Each document stores one record per question/answer exchange. In the current UI, the chat thread is the authenticated user's history for one document; separate thread IDs are not modeled.

**Indexes:**
- `{ owner: 1, createdAt: -1 }` — Fast owner-scoped library and recent-upload queries.
- `{ owner: 1, fileType: 1 }` — Fast type filtering and dashboard aggregation.
- `{ name: "text", extractedText: "text" }` — Declared text index; current document search filters names with escaped case-insensitive regular expressions.

### `Conversation` (`conversations`)
| Field | Type / Constraints | Notes |
| :--- | :--- | :--- |
| `user` | `ObjectId` ref `User`, required | Owner reference |
| `document` | `ObjectId` ref `Document`, required | Target document reference |
| `question` | `String`, required, trimmed, max `2000` | User prompt |
| `answer` | `String`, required, trimmed | Gemini Markdown response |
| `model` | `String`, trimmed | Exact Gemini model ID used |
| `responseTimeMs` | `Number`, `min: 0` | End-to-end AI call latency |
| `tokensUsed` | `Number`, `min: 0` | From `usageMetadata.totalTokenCount` |
| `timestamps` | `createdAt`, `updatedAt` | Automatic |

**Indexes:**
- `{ user: 1, createdAt: -1 }` — Fast newest-first history listing.
- `{ user: 1, document: 1, createdAt: -1 }` — Fast per-document chat threads.
- `{ user: 1, question: "text", answer: "text" }` — Declared text index; current history search uses escaped case-insensitive regular expressions over questions, answers, and matching document names.

### Cascade & Projection Hygiene
- `GET /api/documents` and `GET /api/dashboard` **never** select `extractedText` or `fileData`, keeping payloads lightweight even when large PDFs are stored.
- `GET /api/documents/:id/file` deliberately omits `.lean()` when selecting `+fileData` so Mongoose returns a native Node `Buffer` (with a defensive `Buffer.from(raw.buffer)` guard), and sets RFC 5987 `Content-Disposition` (`inline` for PDF `<iframe>` preview, `attachment` when `?download=true`).
- `DELETE /api/documents/:id` deletes both associated `Conversation` records and the `DocumentModel` record for `req.user.id` so no orphaned chat entries remain.

---

## 4. Authentication & 401 Interceptor Flow

1. **Registration (`POST /api/auth/register`):** Validates `name`, `email`, and raw `password.length >= 8` prior to `bcryptjs.hash()`, prevents duplicates (`409`), and returns an explicit field allowlist without `password`.
2. **Login (`POST /api/auth/login`):** Verifies password against `User.findOne({ email }).select("+password")` and signs a JWT (`{ id: user._id }`, `expiresIn: "1d"`).
3. **Frontend Persistence & Interceptors:**
   - `authCookie.ts` stores the JWT in a `SameSite=Lax` cookie (`expires: 1`).
   - Every `axios` request automatically injects `Authorization: Bearer <token>`.
   - On any `401` from a non-`/auth/login|register` endpoint (including `responseType: "blob"` requests), `client.ts` invokes the registered `AuthContext` handler (debounced via `isHandlingUnauthorized`), clears the cookie and React state, and redirects to `/login` with the server's session-expired notice.

---

## 5. Major Engineering Decisions & Trade-Offs

### 5.1 Option B2 (MongoDB `Buffer` with 5 MB Cap) vs. AWS S3 in Production
- **Why Option B2 for this scope:** Storing `fileData: Buffer` in MongoDB via `multer.memoryStorage()` satisfies a self-contained deployment without provisioning S3 buckets, IAM roles, or local filesystem mounts (which break on ephemeral containers), while staying comfortably below MongoDB's 16 MB BSON document limit via the strict 5 MB upload cap.
- **Production Trade-Offs:**
  - MongoDB BSON documents have a hard **16 MB** limit; storing large binaries bloats WiredTiger cache, backup snapshots, and replication oplogs.
  - Buffering uploads in Node.js heap (`memoryStorage`) limits concurrent upload throughput under heavy load.
- **Production S3 Migration Path:**
  1. Replace `fileData` with `{ storageProvider: "s3", storageKey, bucket }` on `DocumentModel`.
  2. Have `POST /api/documents/upload-url` issue a short-lived **S3 Pre-Signed PUT URL** so clients upload files directly to S3 without passing binary bytes through the Node.js process.
  3. Trigger an async worker (SQS/Lambda) on S3 `ObjectCreated` to extract text, compute metadata, and mark the document `ready`.
  4. Replace `GET /api/documents/:id/file` binary streaming with a short-lived **S3 Pre-Signed GET URL** (with `ResponseContentDisposition`) or CloudFront signed URL.

### 5.2 Direct `@google/genai` SDK vs. LangChain
- **Decision:** Call `@google/genai` (`^3.12.0`) directly in `backend/services/gemini.service.js` without LangChain.
- **Rationale:** Zero abstraction overhead, full control over `systemInstruction`, direct access to `usageMetadata.totalTokenCount` and `ApiError` status codes (e.g., `429 RESOURCE_EXHAUSTED`), trivial model switching, and a smaller dependency footprint.

### 5.3 Thinking Toggle Model Split (Flash-Lite vs. Pro)
- **Decision:** Default `thinking: false` maps to `gemini-3.1-flash-lite` (fast, economical for factual lookups and summaries); `thinking: true` maps to `gemini-3.1-pro-preview` (deeper reasoning for complex or multi-step synthesis; paid API tier required). Both are overridable via `GEMINI_FAST_MODEL` and `GEMINI_PRO_MODEL` without code changes.

### 5.4 React Context + Axios Interceptors vs. Redux
- **Decision:** Manage global auth state with `AuthContext` (`useAuth`) and keep document/chat/history/dashboard state local to each page.
- **Rationale:** Every page fetches fresh server-scoped data on navigation; adding Redux boilerplate would duplicate server state without meaningful benefit.

### 5.5 Document-Scoped Conversational Context
- **Decision:** On each question, load all prior exchanges for the authenticated user and selected document, then send them to Gemini as chronological user/model turns alongside the current document context and question.
- **Rationale:** The existing chat UI presents one continuous thread per selected document, so this preserves follow-up context without accepting client-supplied history or adding a separate thread identifier. The history is read from MongoDB and is owner-scoped.

---

## 6. Scaling & Production Roadmap

1. **Chunked Vector RAG (`gemini-embedding` + Atlas Vector Search):** Currently, `gemini.service.js` passes up to `400,000` characters of `extractedText` in-context. For large multi-document knowledge bases, split documents into overlapping chunks, generate embeddings, retrieve top-$k$ chunks per query, and render inline page/chunk citations.
2. **Streaming Answers (SSE / Fetch Streams):** Stream `generateContentStream` chunks to `ChatPage` so users see tokens immediately instead of waiting for full completion on Pro queries.
3. **Rate Limiting & Retry Queues:** Add per-user Express rate limiting (`express-rate-limit`) alongside exponential backoff / circuit breaking for upstream Gemini `429` bursts.
4. **HttpOnly Cookies & Refresh Tokens:** Move JWT storage from JS-readable cookies (`js-cookie`) to `HttpOnly; Secure; SameSite=Strict` cookies with short-lived access tokens + refresh rotation to eliminate XSS token exfiltration risk.
5. **Background Extraction & OCR:** Offload PDF parsing (and Tesseract/Vision OCR for scanned PDFs) to a job queue (`BullMQ` / worker process) so API event loops remain non-blocking.
6. **Long-Conversation Context Management:** Monitor total prompt size and introduce transparent summarization or archival if full conversation history approaches model context limits.
