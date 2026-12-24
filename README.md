# LeoAxis Smart Lead Generation

An AI-powered PDF business lead management, outreach CRM, and multi-employee workspace built with React, TypeScript, Vite, FastAPI, Google Gemini, Geoapify Places API, and Supabase (PostgreSQL, Storage, and Authentication).

Live App: https://leoaxis-lead.embarko.app

## Core Workflow

1. **Upload PDF** — Admin uploads one or more text-based or scanned multi-page business directory PDFs via drag-and-drop.
2. **AI Extraction** — Backend extracts structured business records using the Gemini API with automatic key and model rotation, preserving phone numbers as strings and flagging incomplete or suspicious entries.
3. **Mandatory Review & Duplicate Detection** — Admin inspects, edits, selects/deselects records, and resolves duplicates before confirming import.
4. **Lead Management & Assignment** — Confirmed leads are saved to Supabase PostgreSQL and can be assigned individually, in bulk, or during PDF import to employee accounts.
5. **Employee Dashboards** — Employees sign in with their own credentials and see only their assigned clients. Only the Admin can upload PDFs, view import history, search new businesses, manage employees, assign leads, or delete records.
6. **Outreach & Follow-ups** — Track calls, WhatsApp outreach, emails, responses, notes, and scheduled/completed follow-ups with two-way sync across Admin and Employee views.
7. **Analytics & Activity History** — Real-time metrics, charts, CSV exports, and complete per-employee activity history formatted in Indian Standard Time (IST).

## Key Features

- **Role-Based Access Control (Admin & Employee)**
  - Admin creates, edits, pauses, resets passwords for, and deletes employee accounts from the **Employees** panel.
  - PBKDF2-SHA256 hashed passwords in the backend database and mirrored into Supabase Authentication.
  - Strict backend enforcement (`403 Forbidden`) preventing employees from uploading PDFs, creating/deleting leads, assigning clients, or managing team accounts.
- **AI PDF Extraction & Import History**
  - Multi-PDF queue with progress indicators, error handling, and raw extracted text inspection.
  - Duplicate detection by Place ID, normalized phone number, email, and normalized business name + address.
  - Uploaded raw PDF files are stored in the private Supabase Storage bucket (`pdf-imports`).
- **Business Discovery**
  - Natural-language search parsing via Gemini and business lookup via Geoapify Places API.
- **Dashboard & Customization**
  - Overview dashboard (defaulting to Last 30 Days), All Leads, Priority Leads, Outreach Management, Employees, Import History, and Analytics.
  - All activity logs and employee histories displayed in Indian Standard Time (`IST`, `UTC+05:30`).
  - Built-in theme customizer with 6 curated themes (including Obsidian Black and Pitch Monochrome) plus independent font color presets and a custom hex picker.

## Architecture & Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Framer Motion, Lucide React
- **Backend**: Python, FastAPI, Uvicorn, `google-genai`, `pypdf`, `psycopg` (PostgreSQL), `pydantic`
- **Database, Storage & Auth**: Supabase PostgreSQL (`leoaxis_*` tables auto-created on startup), Supabase Storage (`pdf-imports` private bucket), Supabase Auth (Admin & Employee mirroring)
- **Hosting**: Embarko (separate frontend and backend services)

## Security

If you clone this repository, no production credentials, database access, or API keys are included:

- `.env`, `.env.local`, `backend/.env`, `*.db`, and credential files are excluded via `.gitignore`.
- All secret keys (Gemini API keys, Geoapify key, Supabase database URL, Supabase service role key, and Admin credentials) are used strictly on the FastAPI backend and are never bundled into the frontend.
- Only `.env.example` and `backend/.env.example` templates are tracked in Git.

## Local Setup

### Prerequisites

- Node.js 18+
- Python 3.11+
- Your own Gemini API key(s), Geoapify API key, and Supabase project (optional locally; SQLite fallback is used if `DATABASE_URL` is omitted)

### 1. Frontend Setup

```bash
npm install
cp .env.example .env.local
```

Configure `.env.local` with your own values:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

Run the frontend:

```bash
npm run dev
```

### 2. Backend Setup

```bash
cd backend
python -m venv .venv
# Windows
.\.venv\Scripts\activate
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
```

Configure `backend/.env` with your own values:

```env
GEMINI_API_KEY=your-gemini-api-key
GEMINI_API_KEYS=key1,key2,key3
GEMINI_MODEL=gemini-3.5-flash-lite
GEOAPIFY_API_KEY=your-geoapify-api-key
DASHBOARD_AUTH_EMAIL=admin@yourdomain.com
DASHBOARD_AUTH_PASSWORD=your-strong-password
DASHBOARD_AUTH_SECRET=your-random-signing-secret
DATABASE_URL=postgresql://user:password@host:5432/postgres?sslmode=require
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Run the backend:

```bash
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

## Database Tables

When `DATABASE_URL` is set, the backend automatically creates these tables in the Supabase `public` schema on startup:

- `leoaxis_employees`
- `leoaxis_pdf_imports`
- `leoaxis_businesses`
- `leoaxis_outreach_activities`
- `leoaxis_followups`
- `leoaxis_activity_logs`

When `DATABASE_URL` is not set, the backend automatically uses a local SQLite database at `backend/data/leoaxis_workspace.db`.

## Key Backend API Endpoints

- `GET /api/health` — Backend health and provider status
- `POST /api/auth/login` / `GET /api/auth/verify` — Admin and Employee authentication
- `POST /api/pdf/extract` — Admin-only Gemini PDF extraction and Supabase Storage upload
- `POST /api/search/parse` / `POST /api/places/search` — Admin-only AI business discovery
- `GET /api/workspace/state` — Role-scoped live workspace state
- `POST /api/workspace/leads` / `PATCH /api/workspace/leads/{id}` / `DELETE /api/workspace/leads/{id}` — Lead CRUD (Admin creates/deletes; Employees update assigned leads only)
- `POST /api/workspace/leads/assign` — Admin-only single/bulk lead assignment
- `POST /api/workspace/pdf-imports` / `DELETE /api/workspace/pdf-imports/{id}` — Admin-only PDF import batch management
- `POST /api/workspace/outreach` / `POST /api/workspace/followups` / `PATCH /api/workspace/followups/{id}` — Outreach and follow-up tracking
- `GET /api/workspace/employees` / `POST /api/workspace/employees` / `PATCH /api/workspace/employees/{id}` / `DELETE /api/workspace/employees/{id}` / `GET /api/workspace/employees/{id}/details` — Admin-only employee management and full history view

## Production Build

```bash
npm run build
```
