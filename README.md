# VisionIQ — complete demo workspace

This project combines the existing 12-page VisionIQ frontend, a student-selection landing page, the supplied transparent logo, the supplied 140-row learning dataset, and a local Express API.

VisionIQ is an AI-powered learning platform that transforms documents and lecture recordings into smart summaries, detailed notes, flashcards, practice questions, and personalized revision materials using AI.

## Project structure

- `frontend/` — landing page, dashboard, and 11 additional HTML modules; shared logo and API adapter in `assets/`.
- `backend/` — Express API, local persistent JSON demo store, CSV/JSON seed data, optional PostgreSQL schema, and upload directory.
- `docs/` — setup and API notes.

## Requirements

- Node.js 20 or newer
- Python 3 (for serving static frontend files)

## Run locally (two terminals)

Terminal 1 — backend:

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Terminal 2 — frontend:

```bash
cd frontend
python3 -m http.server 5500
```

Open `http://localhost:5500`. Select **Your Student Profile** on the landing page. API health check: `http://localhost:5003/api/health`.

The frontend can also fall back to the bundled JSON dataset and browser localStorage if the API is offline. For shared persistence across devices, run the backend and migrate the local store to Supabase using `backend/data/schema.sql`.

## Demo data

`backend/data/demo-learning-data.csv` is the original user-provided dataset. `demo-learning-data.json` is its runtime import. It contains one demo profile, two folders, seven subjects and 140 topic rows. Existing progress, notes, explanations, learning flows, Mermaid source and recall cards are preserved.

## AI configuration

The AI summary endpoint uses Gemini server-side. Put a **newly generated** key in `backend/.env` as `GEMINI_API_KEY`. Do not place secrets in frontend JavaScript, commit `.env`, or paste API secrets into chat. The key previously pasted into the conversation should be revoked/rotated because it has been exposed. File upload currently receives and stores files; extraction for PDF/DOCX/audio is a separate integration step before sending extracted text to `/api/ai/summary`.

## Important demo limitations

- The student selector currently contains the single profile present in the uploaded CSV.
- The local JSON store is intended for a single-user demonstration, not production multi-user hosting.
- The existing HTML modules retain their original UI and many original local interactions. The shared adapter adds the imported subject/topic data panel and reusable API functions; it does not claim every original mock AI, voice, community or external-discovery interaction has become a live cloud feature.
- Before public deployment, implement real authentication, per-user authorization, secure storage policies, upload scanning, rate limits, backups, and production database persistence.


## Universal Material Intelligence (Audio-to-Notes page)

The `frontend/audio-to-notes.html` page now supports uploading PDF, DOCX, PPTX, XLSX, CSV, TXT, MD, PNG, JPG/JPEG/WEBP, MP3, WAV, M4A, WEBM and MP4 files. The backend extracts text from office documents and spreadsheets, and sends image/audio (and textless PDF) content to Gemini for multimodal analysis.

### Setup

1. In `backend/`, run `npm install` after the package.json dependency update.
2. Copy `.env.example` to `.env` and add `GEMINI_API_KEY`.
3. Start backend with `npm run dev` (default API URL: `http://localhost:5003/api`).
4. Serve `frontend/` on port 5500 and open `audio-to-notes.html`.

### API routes

- `POST /api/materials/analyze` — multipart form fields: `file`, `subject`, `level`; extracts or forwards the uploaded material and generates the study pack.
- `POST /api/materials/save` — saves the generated study pack under a subject in the backend JSON store.
- `GET /api/materials` — lists saved study packs.

### Notes

- Default upload limit is 15 MB (`MAX_UPLOAD_MB` in backend `.env`).
- Audio timestamping from an AI model is approximate, not guaranteed word-level diarization. For high-accuracy long-form transcription, connect a dedicated speech-to-text service.
- PDF files with extractable text use local text extraction. Scanned PDFs with no extractable text are passed to Gemini as PDF content.
- Uploaded files are deleted from the temporary upload directory after analysis.
- Keep Gemini API keys in `backend/.env`, never in frontend JavaScript.
