# DocuMind Frontend

The frontend is a React 19 and TypeScript single-page application built with Vite and Tailwind CSS. It provides registration and login, a document library with upload and preview, document-based AI chat, conversation history, and a metrics dashboard.

## Requirements

- Node.js 22 or newer
- npm
- The DocuMind backend running locally (see the repository [README](../README.md))

## Configuration

Copy the example file to `frontend/.env` and adjust the backend API URL if needed:

```env
VITE_API_URL=http://localhost:3000/api
```

## Run locally

From the repository root:

```bash
npm --prefix frontend install
npm --prefix frontend run dev
```

Vite prints the local URL when the development server starts.

## Verify

```bash
npm --prefix frontend run build
npm --prefix frontend run lint
```
