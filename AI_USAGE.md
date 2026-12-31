# AI Usage Log

This document records how AI tools were used throughout the development of **DocuMind (AI-Powered Knowledge Base Assistant)**. Throughout the project, **the developer owned all architectural, product, and security decisions**—choosing Option B2 MongoDB binary storage over S3 for the 5 MB scope, avoiding Redux in favor of React Context, calling `@google/genai` directly without LangChain, designing the Thinking toggle model split, and defining the JWT + 401 lifecycle—and directed AI tools for scaffolding, implementation, and debugging.

---

## 1. Tools Used

- **Google Gemini** (via Antigravity IDE assistant) for architecture review, backend/frontend scaffolding, TypeScript type alignment, API integration, and debugging.
- **GitHub Copilot** (Copilot SDK in VS Code) for a follow-up repository audit, targeted corrections, and aligning project documentation with the implemented code.

---

## 2. How AI Was Used

- **Database Modeling & Storage Design:** Assisted in structuring Mongoose 9 schemas (`User`, `DocumentModel`, `Conversation`) with `select: false` projections on sensitive/heavy fields (`password`, `extractedText`, `fileData`), compound indexes, and field-level validation.
- **Auth & Middleware Hardening:** Helped audit and tighten `auth.controller.js`, `auth.middleware.js`, and Express 5 global error handling (`MulterError`, `ValidationError`, `CastError`, duplicate keys).
- **Option B2 Document Pipeline:** Assisted in writing `upload.middleware.js`, `textExtractor.js` (PDF magic-byte verification, `pdf-parse` extraction, strict UTF-8 decoding), and `document.controller.js` (`inline` vs `?download=true` streaming with RFC 5987 `Content-Disposition`).
- **Direct `@google/genai` Q&A & Metrics:** Assisted in implementing `gemini.service.js` (Flash-Lite vs Pro Thinking toggle, context boundary truncation, HTTP `429` rate-limit detection), `conversation.controller.js`, and `dashboard.controller.js` MongoDB aggregation pipelines.
- **Conversational Context:** Implemented loading earlier question/answer records for the authenticated user and selected document, then sending the entire ordered history to Gemini with the current document context and question.
- **Frontend Auth, Shell & Feature Pages:** Generated and iteratively refined the React 19 + TypeScript + Tailwind CSS v4 UI—starting from Auth pages and the developer's starter `Header.tsx` and `DashboardPage.tsx`, and extending into `AuthContext.tsx`, `api/client.ts` interceptors, `Sidebar.tsx`, `AppShell.tsx`, `DocumentsPage.tsx`, `DocumentDetailPage.tsx`, `ChatPage.tsx`, and `HistoryPage.tsx`.
- **Debugging & Verification:** Diagnosed TypeScript strict checks (`tsc -b`), ESLint rules, ESM `pdf-parse` compatibility, Mongoose `.lean()` binary behavior, React 19 `StrictMode` blob URL revocation, and end-to-end REST verification.
- **Documentation Audit:** Compared setup, architecture, AI usage, and debugging notes against the current source and package manifests; corrected the Node.js prerequisite, local transport description, health response field, and backend package scripts.

---

## 3. Example Prompts Used

- *"Add minimalistic only frontend login and signup pages."*
- *"Wire up the frontend login and signup pages to the backend API."*
- *"After successfully registering it should go to login, and after successfully logging in redirect `/` and `/dashboard` both."*
- *"Implement Option B2 document storage in MongoDB (`fileData` Buffer with 5 MB limit via multer memoryStorage, `select: false` on `extractedText` and `fileData`), PDF/TXT/MD extraction, and inline PDF preview via authenticated blob fetch."*
- *"Integrate `@google/genai` directly without LangChain on `POST /api/ask`, add a Thinking toggle switching between Flash-Lite and Pro, persist tokens and response time, and handle 429 quota errors cleanly."*
- *"Build upon my started `DashboardPage.tsx` and `Header.tsx` with a responsive `Sidebar`, `AppShell`, `axios` 401 session-expired interceptor, and document/chat/history pages without Redux."*
- *"For each iteration in a conversation, have the backend fetch that conversation's full history and send it to the model."*
- *"Verify whether all `.md` files match the project codebase, fix discrepancies, and remove backend test scripts and test-only dependencies."*

---

## 4. AI-Generated Code

- **Backend Models & Services:**
  - `backend/models/User.js`, `backend/models/Document.js`, `backend/models/Conversation.js`
  - `backend/middleware/auth.middleware.js`, `backend/middleware/upload.middleware.js`
  - `backend/utils/textExtractor.js`, `backend/services/gemini.service.js`
  - `backend/controllers/{auth,document,conversation,dashboard}.controller.js`
  - `backend/routes/{auth,document,conversation,dashboard}.routes.js` and `backend/server.js`
- **Frontend Foundation & Pages:**
  - `frontend/src/types/api.ts`, `frontend/src/utils/{authCookie,validation}.ts`
  - `frontend/src/api/client.ts`, `frontend/src/context/AuthContext.tsx`
  - `frontend/src/components/{AuthLayout,FormField,Header,Sidebar,AppShell}.tsx`
  - `frontend/src/pages/{LoginPage,SignupPage,DashboardPage,DocumentsPage,DocumentDetailPage,ChatPage,HistoryPage}.tsx`
  - `frontend/src/App.tsx`

---

## 5. Manual Modifications Made by the Developer

- **Environment & Infrastructure Setup:** Created and configured `backend/.env` (`PORT=3000`, `MONGO_URL`, `SALT_ROUNDS`, `JWT_SECRET`, `GEMINI_API_KEY`) and `frontend/.env` (`VITE_API_URL`), and configured MongoDB Atlas network access.
- **Architectural & Stack Guardrails:** Enforced **no Redux** on the frontend (React Context + `axios` interceptors), **no LangChain** on the backend (direct `@google/genai`), **Option B2** MongoDB storage capped at 5 MB, and explicit flash-lite vs pro model routing behind the Thinking toggle.
- **Conversation Context:** Kept history server-authoritative: each ask loads prior turns scoped by authenticated user and selected document, rather than trusting a client-supplied transcript.
- **Auth UX & Starter Dashboard/Header Direction:** Authored the initial `Header.tsx` and `DashboardPage.tsx` layout structure (`renderDocumentsSummary`, `renderChatHistorySummary`, `renderTokensSummary`, `recentSearches`), specified post-registration redirect to `/login`, and required both `/` and `/dashboard` to resolve to the authenticated dashboard.
- **Manual Code Review & Bug Discovery:** Inspected generated network requests in browser DevTools, caught `404` path mismatches and port `5000` vs `3000` defaults, and verified real PDF uploads, previews, and Gemini model responses end-to-end.

---

## 6. Where AI Gave Wrong or Incomplete Suggestions

1. **Deprecated React 19 Event Type (`FormEvent`):** Initial form submit handlers used `FormEvent<HTMLFormElement>`, which is marked `@deprecated` in `@types/react` v19.3+. Replaced with `SubmitEvent<HTMLFormElement>`.
2. **`.env` Path Resolution in ESM:** Early `dotenv.config({ path: "../.env" })` assumed root execution, leaving `MONGO_URL` `undefined` when `.env` lived at `backend/.env`. Fixed with `path.resolve(import.meta.dirname, ".env")`.
3. **API Port & Auth Endpoint Mismatches:** Initial `axios` config defaulted to port `5000` instead of `3000`, and `SignupPage.tsx` briefly posted to `/auth/signup` instead of `/auth/register`.
4. **Pre-Hash Password Validation & Field Leak (`auth.controller.js`):** Early registration code ran `bcryptjs.hash()` before `User.create()`, which caused even a 1-character password to satisfy Mongoose's `minlength: 8` check (since the bcrypt hash is 60 characters), and returned `savedUser` directly in JSON, leaking the hashed password. Fixed by validating raw password length before hashing and returning an explicit field allowlist.
5. **Starter `Header.tsx` & `DashboardPage.tsx` Navigation/Build Bugs:** `Header.tsx` imported `"../utils/authCookie.js"` (inconsistent with TypeScript module imports), used a relative `<Link to="chat">` that broke when clicked from nested routes like `/documents/:id`, and called `clearAuthToken()` directly without resetting `AuthContext` state. `DashboardPage.tsx` also rendered a duplicate `<Header />` inside `AppShell` and left unused state variables (`TS6133`) that broke `tsc -b`.
6. **`pdf-parse` v1 ESM Import & Express 5 Error Handling:** Importing `pdf-parse` v1 in a Node ESM project can trigger its `index.js` debug self-test (`./test/data/05-versions-space.pdf`), and multer's `LIMIT_FILE_SIZE` without explicit error handling falls through as an HTML `500` instead of JSON `413`. Fixed via `pdf-parse/lib/pdf-parse.js` `createRequire` fallback in `textExtractor.js` and explicit `MulterError` handling in both `upload.middleware.js` and `server.js`.
7. **Mongoose `.lean()` Binary & `Blob` Error Traps:** Using `.lean()` on `GET /api/documents/:id/file` returns a MongoDB BSON `Binary` wrapper rather than a native Node `Buffer`, and unescaped non-ASCII filenames in `Content-Disposition` throw `ERR_INVALID_CHAR`. On the frontend, `responseType: "blob"` wraps JSON error bodies inside a `Blob`, and React 19 `StrictMode` double-invocation of effects can prematurely revoke `URL.createObjectURL` unless scoped cleanly inside the effect cleanup.
8. **Missing Conversational Context:** The initial ask flow sent only the current question and document text, so follow-up questions could not refer to earlier turns. Updated the backend to load prior user/document exchanges in chronological order and send them as model conversation history.

---

## 7. How AI Output Was Verified

- **Frontend Type Checking & Bundling:** Ran `npm --prefix frontend run build` (`tsc -b && vite build`) to confirm zero TypeScript or Vite bundling errors.
- **Frontend Linting:** Ran `npm --prefix frontend run lint` (`eslint .`) to verify React Hooks rules, dependency arrays, and clean code across all components and pages.
- **Backend Syntax & Dependency Audit:** Verified backend `.js` modules with `node --check`.
- **Conversation Context Check:** Verified the generated Gemini request contains prior user/model turns in order and ends with the current document context and question.
- **Live Integration & Browser Verification:** Tested against the running Express 5 + MongoDB + Gemini backend (`backend/.env`), verifying registration/login/401 handling, `.pdf`/`.txt`/`.md` uploads and rejections (empty, bad MIME, >5 MB -> 413), inline PDF preview and download, `POST /api/ask` with Thinking OFF (flash-lite) and Thinking ON (pro), Gemini HTTP 429 handling, `/api/history` filtering, `/api/dashboard` metrics, and cascade delete.
