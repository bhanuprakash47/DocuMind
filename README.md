# DocuMind — AI-Powered Knowledge Base Assistant

DocuMind is a full-stack AI knowledge base web application that lets users upload `.pdf`, `.txt`, and `.md` documents, preview and manage them securely, and ask grounded questions powered directly by Google's `@google/genai` SDK with a speed-vs-reasoning **Thinking** toggle, persistent conversation history, and an analytics dashboard.

---

## Key Features

- **JWT Authentication & Session Lifecycle**
  - User registration, login, and session verification (`GET /api/auth/me`) with `bcryptjs` password hashing and `jsonwebtoken` bearer tokens.
  - Strictly owner-scoped backend queries and an `axios` 401 response interceptor on the frontend that clears stale cookies/state and redirects to `/login` with a session-expired notice.
- **Document Management & Inline Preview (Option B2)**
  - Drag-and-drop and file-picker upload (`POST /api/documents`) with a 5 MB cap via `multer.memoryStorage()`, extension/MIME/magic-byte validation (`%PDF-`), strict UTF-8 decoding for text/Markdown, and server-side text extraction (`pdf-parse` for PDFs).
  - Stores binary file data (`fileData: Buffer`, `select: false`), `extractedText` (`select: false`), and computed metadata (`mimeType`, `sizeBytes`, `pageCount`, `wordCount`, `charCount`) directly in MongoDB.
  - Searchable, filterable document library (`pdf`, `txt`, `md`), inline PDF preview (`<iframe>` powered by authenticated `axios` blob fetching), rendered Markdown preview (`react-markdown`), plain-text preview, authenticated file download (`?download=true`), and cascade delete (document + its conversations).
- **Direct `@google/genai` Q&A with Thinking Toggle**
  - `POST /api/ask` calls Google Gemini directly via `@google/genai` (no LangChain abstraction), using extracted document text and the complete chronological question/answer history for the authenticated user's selected document.
  - Each saved exchange becomes context for the next question. The current chat thread is scoped by user and document; switching documents switches threads.
  - **Thinking Toggle** in the chat composer:
    - **Thinking OFF (default):** routes to Gemini Flash-Lite (`gemini-3.1-flash-lite`) for low-latency answers.
    - **Thinking ON:** routes to Gemini Pro (`gemini-pro-latest`) for deeper reasoning on complex questions.
  - Graceful upstream failure handling, including dedicated **HTTP `429`** (`RATE_LIMIT_EXCEEDED`) responses and retry UI banners when Gemini quota/rate limits are hit.
- **Conversation History & Metrics Dashboard**
  - Persists every exchange (`user`, `document`, `question`, `answer`, `model`, `tokensUsed`, `responseTimeMs`, timestamps) and exposes searchable, filterable history (`GET /api/history` by search text, document, and model).
  - The chat UI loads the selected document's previous exchanges for display, while the backend independently loads and sends those turns to Gemini for contextual follow-up answers.
  - Dashboard (`GET /api/dashboard`) aggregates total documents, total storage size, file-type breakdown (`pdf`/`txt`/`md`), recent uploads, total chats, average response time, recent conversations, total tokens, per-model token breakdown, and unified search linking directly to `/documents/:id` and `/chat/:id`.

---

## Tech Stack

### Frontend
- **React 19** + **TypeScript 6** + **Vite 8**
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **React Router v7** (`react-router-dom`), **Axios**, **js-cookie**, **lucide-react**, **react-markdown**
- **State management:** React Context (`AuthContext`) + local component state (**no Redux** / `@reduxjs/toolkit` / `react-redux`)

### Backend
- **Node.js** (ESM `"type": "module"`) + **Express 5** (`^5.3.0`)
- **MongoDB & Mongoose 9** (`^9.13.7`)
- **`@google/genai`** (`^3.12.0`) called directly (**no LangChain**)
- **Auth & Upload Utilities:** `bcryptjs`, `jsonwebtoken`, `multer` (memory storage), `pdf-parse`, `cors`, `dotenv`

---

## Project Structure

```text
GVCC_Solutions/
├── backend/
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── conversation.controller.js
│   │   ├── dashboard.controller.js
│   │   └── document.controller.js
│   ├── middleware/
│   │   ├── auth.middleware.js
│   │   └── upload.middleware.js
│   ├── models/
│   │   ├── Conversation.js
│   │   ├── Document.js
│   │   └── User.js
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── conversation.routes.js
│   │   ├── dashboard.routes.js
│   │   └── document.routes.js
│   ├── services/
│   │   └── gemini.service.js
│   ├── utils/
│   │   └── textExtractor.js
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── api/client.ts
│   │   ├── components/
│   │   │   ├── AppShell.tsx
│   │   │   ├── AuthLayout.tsx
│   │   │   ├── FormField.tsx
│   │   │   ├── Header.tsx
│   │   │   └── Sidebar.tsx
│   │   ├── context/AuthContext.tsx
│   │   ├── pages/
│   │   │   ├── ChatPage.tsx
│   │   │   ├── DashboardPage.tsx
│   │   │   ├── DocumentDetailPage.tsx
│   │   │   ├── DocumentsPage.tsx
│   │   │   ├── HistoryPage.tsx
│   │   │   ├── LoginPage.tsx
│   │   │   └── SignupPage.tsx
│   │   ├── types/api.ts
│   │   ├── utils/
│   │   │   ├── authCookie.ts
│   │   │   └── validation.ts
│   │   └── App.tsx
│   └── package.json
├── ARCHITECTURE.md
├── AI_USAGE.md
├── DEBUG_NOTES.md
└── README.md
```

The frontend also has a focused setup guide in [`frontend/README.md`](./frontend/README.md).

---

## Setup & Installation

### Prerequisites
- **Node.js** v22+ (required by the installed Google GenAI SDK; developed and verified on Node.js v25.6.1)
- **npm**
- **MongoDB** (Atlas cluster or local MongoDB instance)
- **Google Gemini API Key**

### 1. Install Dependencies

```bash
# Install backend dependencies
npm --prefix backend install

# Install frontend dependencies
npm --prefix frontend install
```

### 2. Configure Environment Variables

Create `backend/.env` and `frontend/.env` using placeholder values appropriate for your environment (never commit real secrets):

#### `backend/.env`
```env
PORT=3000
MONGO_URL=mongodb+srv://<username>:<password>@<cluster-url>/documind?retryWrites=true&w=majority
SALT_ROUNDS=12
JWT_SECRET=replace-with-a-long-random-secret
GEMINI_API_KEY=replace-with-your-gemini-api-key

# Optional model overrides (defaults shown below)
# GEMINI_FAST_MODEL=gemini-3.1-flash-lite
# GEMINI_PRO_MODEL=gemini-pro-latest
```

#### `frontend/.env`
```env
VITE_API_URL=http://localhost:3000/api
```

---

## Running Locally

Start the backend and frontend in separate terminals from the repository root:

```bash
# Terminal 1 — Start the Express API server (port 3000)
node backend/server.js

# Terminal 2 — Start the Vite React dev server
npm --prefix frontend run dev
```

### Verification & Build Commands

```bash
# Backend syntax verification (PowerShell / bash)
node --check backend/server.js

# Frontend TypeScript check + production bundle
npm --prefix frontend run build

# Frontend ESLint check
npm --prefix frontend run lint
```

---

## API Endpoint Summary

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Health check (`200`) |
| `POST` | `/api/auth/register` | Public | Register a new user (validates name, email, 8+ char password; hashes via `bcryptjs`) |
| `POST` | `/api/auth/login` | Public | Authenticate user and issue JWT (`1d` expiry) |
| `GET` | `/api/auth/me` | Bearer JWT | Return current authenticated user |
| `POST` | `/api/documents` | Bearer JWT | Upload `.pdf`/`.txt`/`.md` (<= 5 MB), extract text, persist binary + metadata |
| `GET` | `/api/documents` | Bearer JWT | List owner documents (supports `?search=` and `?fileType=pdf|txt|md`) |
| `GET` | `/api/documents/:id` | Bearer JWT | Fetch single document metadata + `extractedText` |
| `GET` | `/api/documents/:id/file` | Bearer JWT | Stream stored binary (`inline` default, `attachment` with `?download=true`) |
| `DELETE` | `/api/documents/:id` | Bearer JWT | Delete document and all associated conversations |
| `POST` | `/api/ask` | Bearer JWT | Ask a question about a document (`thinking: boolean` switches Flash-Lite vs Pro) |
| `GET` | `/api/history` | Bearer JWT | Search & filter conversations (`?search=`, `?documentId=`, `?model=`, `?limit=`) |
| `GET` | `/api/history/:id` | Bearer JWT | Fetch a single conversation (used for deep-linking `/chat/:id`) |
| `GET` | `/api/dashboard` | Bearer JWT | Aggregated document, chat, token metrics, and unified `?search=` results |

---

## Key Design Decisions

- **Option B2 MongoDB Binary Storage (5 MB Cap):** Uploading directly into `multer.memoryStorage()` and storing `fileData: Buffer` (`select: false`) inside MongoDB eliminates local disk state and external bucket provisioning for the 5 MB scope, while keeping list/dashboard queries fast by excluding `fileData` and `extractedText` by default. See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the S3 + pre-signed URL migration path.
- **Direct `@google/genai` SDK Integration:** Calling `ai.models.generateContent` directly keeps prompt assembly, system instructions, token accounting (`usageMetadata.totalTokenCount`), model switching, and HTTP `429` error detection transparent without LangChain overhead.
- **React Context + Axios Interceptors (No Redux):** Authentication state is centralized in `AuthContext` paired with `js-cookie` and `axios` request/response interceptors, while page-level data fetching remains local to each route.

---

## Future Improvements

- **Object Storage & Streaming (S3 / GCS):** Offload `fileData` to S3 with pre-signed upload/download URLs and background extraction workers for files larger than 5 MB.
- **Chunked RAG & Vector Embeddings:** Replace whole-document context truncation (`400,000` chars) with semantic chunking and vector retrieval (`text-embedding` / Atlas Vector Search) for multi-document Q&A and citations.
- **Long-Conversation Context Management:** Full per-document chat history is sent with each question; add context-budget monitoring and transparent summarization if long conversations approach model limits.
- **Streaming AI Responses (SSE):** Stream Gemini tokens incrementally to `ChatPage` for lower perceived latency, especially in Pro/Thinking mode.
- **Automated Test Suite:** Add Vitest + Supertest CI suites with mocked Gemini responses and ephemeral MongoDB instances.
