# Debug Notes

This document logs real defects encountered and resolved while building **DocuMind**, structured by **Problem**, **Root cause**, **Investigation**, and **Solution**.

---

## Issue 1: Pre-Hash Password Validation Bypass & Password Hash Leak on Registration

### Problem
During authentication hardening, `POST /api/auth/register` accepted passwords shorter than 8 characters (even though `backend/models/User.js` specifies `minlength: 8`) and risked returning the hashed `password` property in the registration response.

### Root Cause
1. `register()` in `backend/controllers/auth.controller.js` hashed `password` with `bcryptjs.hash()` **before** calling `User.create({ name, email, password: hashedPassword })`. Because a bcrypt hash is always ~60 characters long, Mongoose's `minlength: 8` validator always passed regardless of the raw password length.
2. In Mongoose, `select: false` applies to **queries** (`find`, `findOne`), not to a newly created document instance returned by `User.create(...)`. Returning `savedUser` directly in `res.status(201).json({ user: savedUser })` serialized the in-memory `password` hash in the HTTP response.

### Investigation
Reviewed `backend/models/User.js` alongside `backend/controllers/auth.controller.js` and tested `POST /api/auth/register` with a 4-character password, observing a `201` response containing `user.password` instead of a `400` validation error.

### Solution
Updated `backend/controllers/auth.controller.js` to:
- Validate `password.length >= 8`, `name` length (`2–100`), and normalized `email` (`trim().toLowerCase()`) **before** calling `bcryptjs.hash()`.
- Return an explicit safe projection (`{ _id, name, email, createdAt, updatedAt }`) from `register()` so `password` is never serialized.

---

## Issue 2: Frontend Build Failures (`TS6133`), Relative Route Bug in `Header.tsx`, and Duplicate Header

### Problem
Running `npm --prefix frontend run build` (`tsc -b && vite build`) and `lint` failed with TypeScript unused-variable errors in `DashboardPage.tsx`, an inconsistent `.js` extension import in `Header.tsx`, broken navigation when clicking **Ask AI** from nested routes like `/documents/:id`, and a duplicate header once `AppShell` was introduced.

### Root Cause
1. Starter `frontend/src/pages/DashboardPage.tsx` declared unused state (`setSearchResults`, `apiResponse`, `setApIResponse`) triggering `TS6133` under strict `tsconfig`, and rendered `<Header />` directly inside the page component.
2. Starter `frontend/src/components/Header.tsx` imported `"../utils/authCookie.js"` instead of `"../utils/authCookie"`, used a relative `<Link to="chat">` (which resolves to `/documents/chat` when on `/documents/:id` instead of `/chat`), and cleared only the cookie on Sign Out without resetting `AuthContext`'s `token` React state.

### Investigation
Ran `npm --prefix frontend run build` and `npm --prefix frontend run lint`, inspected `Header.tsx` and `DashboardPage.tsx`, and traced React Router v7 relative link resolution across nested routes.

### Solution
- Fixed `frontend/src/components/Header.tsx` to use `NavLink` with absolute paths (`/dashboard`, `/documents`, `/chat`, `/history`), removed the `.js` import suffix, and wired Sign Out to `logout()` from `useAuth()` so cookie, React state, and `/login` redirect stay synchronized.
- Refactored `frontend/src/pages/DashboardPage.tsx` to remove the inline `<Header />` (rendered once in `frontend/src/components/AppShell.tsx`) and eliminated all unused state variables while preserving `renderDocumentsSummary`, `renderChatHistorySummary`, `renderTokensSummary`, and `recentSearches`.

---

## Issue 3: Express 5 `MulterError` `LIMIT_FILE_SIZE` Returning `500` & `pdf-parse` ESM Self-Test Failure

### Problem
1. Uploading files over 5 MB could fall through Express error handling as an HTML `500` instead of a clean JSON `413 Payload Too Large` error.
2. Importing `pdf-parse` v1 (`1.1.4`) inside a Node.js ESM (`"type": "module"`) backend risks triggering `pdf-parse/index.js`'s internal debug self-test (`./test/data/05-versions-space.pdf`), throwing `ENOENT` on startup or import.

### Root Cause
1. `multer`'s `limits: { fileSize: 5 * 1024 * 1024 }` passes a `MulterError` (`err.code === "LIMIT_FILE_SIZE"`) to `next(err)`. Without a route/global `MulterError` mapper registered after all routes in Express 5, Express's default error handler emits an HTML `500` response.
2. `pdf-parse` v1's main entrypoint (`index.js`) checks `!module.parent` to decide whether to run a local test PDF read; under ESM `import("pdf-parse")`, `module.parent` behavior can trigger that test block, whereas `pdf-parse/lib/pdf-parse.js` exports only the parser function.

### Investigation
Inspected `backend/server.js`, `backend/middleware/upload.middleware.js`, and `backend/utils/textExtractor.js`, and verified PDF extraction against real PDF buffers under Node v25.6.1 ESM.

### Solution
- In `backend/middleware/upload.middleware.js` and `backend/server.js`, explicitly caught `multer.MulterError` (`LIMIT_FILE_SIZE` -> HTTP `413` JSON `{ message: "File exceeds the 5 MB upload limit.", code: "LIMIT_FILE_SIZE" }`; other `MulterError` -> HTTP `400` JSON), plus Express 5 JSON 404 and global JSON error handlers.
- In `backend/utils/textExtractor.js`, implemented an ESM-safe loader that falls back to `createRequire(import.meta.url)("pdf-parse/lib/pdf-parse.js")` (and also supports `pdf-parse` v2's `PDFParse` class), combined with `%PDF-` header validation and clean `400` errors for encrypted/corrupted PDFs.

---

## Issue 4: Mongoose 9 `.lean()` Binary Wrapper, Non-ASCII `Content-Disposition` Crash, and Blob/StrictMode Preview Bugs

### Problem
Streaming uploaded documents via `GET /api/documents/:id/file` and previewing PDFs in `DocumentDetailPage.tsx` exposed three subtle binary-handling pitfalls:
1. Using `.lean()` on a Mongoose query selecting `fileData` returns a MongoDB BSON `Binary` object (`{ _bsontype: 'Binary', buffer: Uint8Array }`) rather than a Node `Buffer`, causing `res.send(document.fileData)` to serialize JSON instead of raw PDF bytes.
2. Filenames containing non-ASCII characters (e.g., em-dashes, quotes, or Unicode characters) passed raw into `res.setHeader("Content-Disposition", ...)` throw Node's `TypeError [ERR_INVALID_CHAR]: Invalid character in header content ["Content-Disposition"]`.
3. On the frontend, `axios` calls with `responseType: "blob"` wrap JSON error bodies (like `401` or `404`) inside a `Blob`, hiding `err.response.data.message`, and React 19 `<StrictMode>` double-invokes `useEffect` cleanup, which revokes a blob URL stored outside the effect before the second mount renders the `<iframe>`.

### Root Cause
- Mongoose `.lean()` skips schema `Buffer` hydration.
- HTTP headers only allow ASCII printable characters unless RFC 5987 `filename*=UTF-8''...` encoding is used alongside an ASCII-sanitized `filename="..."` fallback.
- `axios` honors `responseType: "blob"` even on non-2xx responses, and React 19 `StrictMode` mounts -> unmounts -> remounts effects in development.

### Investigation
Traced `document.controller.js` (`getDocumentFile`), `frontend/src/types/api.ts` (`extractApiErrorMessage`), `frontend/src/api/client.ts` (401 interceptor), and `frontend/src/pages/DocumentDetailPage.tsx` (`useEffect` PDF blob lifecycle).

### Solution
- Omitted `.lean()` in `getDocumentFile()` and normalized `Buffer.isBuffer(raw) ? raw : Buffer.from(raw.buffer)` before setting `Content-Length` and sending `res.status(200).send(buffer)`.
- Added `buildContentDisposition()` in `backend/controllers/document.controller.js` to strip control chars, emit an ASCII-safe `filename="..."`, and include RFC 5987 `filename*=UTF-8''${encodeURIComponent(safeName)}`.
- Updated `extractApiErrorMessage()` and the `401` interceptor in `frontend/src/api/client.ts` to inspect `data instanceof Blob`, await `data.text()`, and parse JSON `message`.
- Scoped `isCancelled` and `URL.revokeObjectURL(objectUrl)` inside the `useEffect` closure in `DocumentDetailPage.tsx` so each mount manages and cleans up its own object URL cleanly under React 19 `StrictMode`.

---

## Issue 5: `.env` Path Resolution, Port Mismatch, and React 19 `FormEvent` Deprecation (Early Baseline)

### Problem
During initial setup, `MONGO_URL` was `undefined` on backend startup, `axios` requests defaulted to port `5000` while Express listened on `3000`, `SignupPage.tsx` targeted `/auth/signup` instead of `/auth/register`, and `@types/react` v19.3+ flagged `FormEvent<HTMLFormElement>` as `@deprecated`.

### Root Cause
`dotenv.config({ path: "../.env" })` resolved relative to `process.cwd()` rather than `backend/.env`, `client.ts` had a hardcoded `http://localhost:5000/api` fallback, and TypeScript types were written against React 18 conventions.

### Investigation
Observed MongoDB startup failure (`MONGO_URL` undefined), browser DevTools `404` / connection refused errors, and IDE TypeScript deprecation diagnostics.

### Solution
- Resolved `backend/.env` deterministically via `dotenv.config({ path: path.resolve(import.meta.dirname, ".env") })` in `backend/server.js`.
- Updated `frontend/src/api/client.ts` fallback to `http://localhost:3000/api` and aligned `SignupPage.tsx` to `POST /api/auth/register`.
- Replaced deprecated `FormEvent<HTMLFormElement>` with `SubmitEvent<HTMLFormElement>` across all form handlers.

---

## Issue 6: Health Check Response Field Typo

### Problem
The public `GET /health` endpoint returned its status text under `messge` instead of the conventional `message` field.

### Root Cause
The response object in `backend/server.js` contained a misspelled property name.

### Investigation
Inspected the health response against its documented API contract and found the misspelled field. After correcting it, exercised the endpoint to verify the response shape.

### Solution
Changed the response property to `message` and verified that `GET /health` returns HTTP `200` with `{ "message": "Server is reachable." }`.

---

## Issue 7: Follow-Up Questions Lost Chat Context

### Problem
Gemini received the current question and document text, but not earlier exchanges, so follow-up questions could not reliably refer to previous answers.

### Root Cause
`POST /api/ask` called the Gemini service without loading prior `Conversation` records. The UI displayed history, but that history was not part of the model request.

### Investigation
Compared the chat history fetch in `ChatPage.tsx` with the backend ask request and prompt construction. The client sent only `documentId`, `question`, and `thinking`; the backend built a prompt from the current question and document alone.

### Solution
Before calling Gemini, `askQuestion()` now loads prior exchanges scoped to the authenticated user and selected document, ordered oldest-first. The Gemini service sends each earlier question and answer as user/model turns, followed by the current document context and question. The saved response is then included on the next request.
