# AI Usage Log

This document records how AI tools were used during the development of the **AI-Powered Knowledge Base Assistant** up to the current authentication and frontend milestone.

---

## 1. AI Tools Used
- **Google Gemini** (via Antigravity IDE assistant) for schema design, frontend UI scaffolding, API integration, and debugging.

---

## 2. How AI Was Used
- **Database Modeling:** Assisted in structuring Mongoose schemas (`User`, `Document`, `Conversation`) with field-level validation and timestamps.
- **Frontend Auth UI:** Generated minimalistic, responsive Login, Signup, and placeholder Dashboard pages using React 19, TypeScript, Tailwind CSS v4, React Router v7, and `lucide-react`.
- **API Integration & Debugging:** Wired `axios` to the Express authentication endpoints and diagnosed environment loading, route mounting, and endpoint path mismatches.

---

## 3. Example Prompts Used
- *"Add minimalistic only frontend login and signup pages."*
- *"Wire up the frontend login and signup pages to the backend API."*
- *"After successfully registering it should go to login, and after successfully logging in redirect `/` and `/dashboard` both."*

---

## 4. What Code Was AI-Generated
- **Backend Models (assisted):** `backend/models/User.js`, `backend/models/Document.js`, `backend/models/Conversation.js`.
- **Frontend Auth & Routing:**
  - `frontend/src/components/AuthLayout.tsx`
  - `frontend/src/components/FormField.tsx`
  - `frontend/src/utils/validation.ts`
  - `frontend/src/pages/LoginPage.tsx`
  - `frontend/src/pages/SignupPage.tsx`
  - `frontend/src/pages/DashboardPage.tsx`
  - `frontend/src/api/client.ts`
  - `frontend/src/App.tsx`

---

## 5. What Was Modified Manually
- Moved and configured `.env` files (`backend/.env` with `PORT=3000`, `MONGO_URL`, `SALT_ROUNDS`, and `frontend/.env` with `VITE_API_URL`), and updated MongoDB Atlas IP access list settings.
- Specified the post-registration redirect to `/login` and protected route behavior for both `/` and `/dashboard`.
- Reviewed generated code and tested endpoints via browser DevTools to identify `404` and environment mismatches.

---

## 6. Where AI Gave Incorrect or Incomplete Suggestions
1. **Deprecated React Type (`FormEvent`):** Initial form handlers used `FormEvent<HTMLFormElement>`, which is marked `@deprecated` in `@types/react` v19.3+. Replaced with `SubmitEvent<HTMLFormElement>`.
2. **`.env` Path Resolution:** `dotenv.config({ path: "../.env" })` assumed `.env` was at the repository root, causing `MONGO_URL` to be `undefined` when `.env` was placed inside `backend/.env`. Fixed using `path.resolve(import.meta.dirname, ".env")`.
3. **API Base URL & Endpoint Mismatch:** The initial `axios` fallback used port `5000` instead of `3000`, and `SignupPage.tsx` briefly targeted `/auth/signup` instead of `/auth/register` (matching `backend/routes/auth.routes.js`), resulting in a `404 Not Found` in browser testing.

---

## 7. How Correctness Was Verified
- **Type Checking & Build:** Ran `npm --prefix frontend run build` (`tsc -b && vite build`) after every change to ensure zero TypeScript or bundling errors.
- **Linting:** Ran `npm --prefix frontend run lint` (`eslint .`) to verify React hooks and code quality rules.
- **Backend Syntax & Startup:** Verified syntax with `node --check` and confirmed MongoDB connection and Express startup on port `3000`.
- **Network Inspection:** Used browser DevTools Network tab to verify request URLs, HTTP status codes, and CORS headers.
