# LeoAxis Smart Lead Generation — FastAPI Backend

This backend handles Gemini AI natural-language search interpretation securely on the server side so `GEMINI_API_KEY` is never exposed to the browser.

## Local Setup

1. Create and activate a Python virtual environment inside `backend/`:
   ```bash
   cd backend
   python -m venv .venv
   # Windows PowerShell:
   .\.venv\Scripts\Activate.ps1
   # macOS/Linux:
   source .venv/bin/activate
   ```
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Configure `backend/.env` from `backend/.env.example`:
   ```env
   GEMINI_API_KEY=<your-gemini-api-key>
   GEMINI_MODEL=gemini-3.5-flash-lite
   GOOGLE_MAPS_API_KEY=<your-google-maps-places-new-api-key>
   CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174
   ```
4. Start the FastAPI server:
   ```bash
   uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
   ```

## Endpoints

- `GET /api/health` — Returns backend status and whether `GEMINI_API_KEY` and `GOOGLE_MAPS_API_KEY` are configured (`true`/`false`, never the keys themselves).
- `POST /api/search/parse` — Accepts `{ "query": "..." }`, calls Gemini with structured JSON schema output, validates via Pydantic, and returns the structured search intent.
- `POST /api/places/search` — Calls official Google Places API (New) Text Search (`places:searchText`) using `GOOGLE_MAPS_API_KEY` and minimal `X-Goog-FieldMask`, handles pagination and `place_id` deduplication, and classifies website verification accurately without guessing.

## Security Notes

- Never commit `backend/.env` or place `GEMINI_API_KEY` in frontend `VITE_*` variables.
- Rate limiting (`RATE_LIMIT_REQUESTS` per `RATE_LIMIT_WINDOW_SECONDS`) and request timeouts (`GEMINI_TIMEOUT_SECONDS`) are enforced server-side.
