# VisionIQ API reference

Base URL: `http://localhost:5003/api`

- `GET /health` — service and AI configuration status
- `GET /demo/profiles` — available demonstration profiles
- `POST /demo/select` — select the supplied profile (`{"profileId":"profile_001"}`)
- `GET/PATCH /profile` — read/update demo profile
- `GET /dashboard` — dashboard metrics and recent topics
- `GET /subjects` and `GET /subjects/:id` — subject/chapter summaries
- `GET /topics?subject=Operating%20System&status=completed` — topic catalogue
- `PATCH /topics/:id` — update topic status/progress/notes
- `GET /flashcards` — all supplied recall cards
- `GET/POST /revisions`, `PATCH /revisions/:id` — revision planner data
- `POST /sessions`, `GET /analytics` — practice sessions and progress analytics
- `POST /ai/summary` — generate a source-grounded study summary from extracted text
- `POST /uploads` — receive a supported file (multipart field name `file`)

The frontend shared adapter is `frontend/assets/visioniq-app.js` and exposes `window.VisionIQ` (`request`, `topics`, `subjects`, `updateTopic`, `flashcards`).
