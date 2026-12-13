# AgroSmart AI — Architecture

## Overview

```
Browser (React + Vite + Tailwind, Vercel)
   │  Axios, Bearer JWT, VITE_API_URL
   ▼
FastAPI backend (Vercel or Render)  ──► Open-Meteo (weather, no key)
   │  SQLAlchemy                      ──► OpenAI (optional, env key, server-side only)
   ▼
PostgreSQL (Neon in production) / SQLite (local quick mode)
```

## Backend layers (`backend/app/`)

- **API layer** — `api/v1/routers/`: one router per module (auth, users, farms, fields, crops, weather, recommendations, disease, irrigation, expenses, harvests, assistant, reports, notifications, dashboard). Routers validate input via Pydantic schemas, enforce ownership, and delegate logic to services.
- **Core** — `core/config.py` (env settings, `postgres://` normalization), `core/security.py` (PBKDF2 password hashing, JWT access/refresh, hashed revocable refresh + reset tokens), `core/deps.py` (current-user + role dependencies), `core/rate_limit.py` (in-memory limiter for auth/assistant).
- **Database** — `database/session.py` (engine from `DATABASE_URL`, SQLite fallback), `database/base.py`, `models/` (16+ tables: users, farms, fields, crops, crop_varieties, weather_records, crop_recommendations, disease_scans, irrigation_plans, irrigation_records, expenses, harvests, chatbot_conversations, chatbot_messages, notifications, audit_logs, refresh_tokens, password_reset_tokens). Alembic in `backend/alembic/`; tables also auto-created on startup for SQLite quick mode.
- **Schemas** — `schemas/`: Pydantic v2 request/response models; passwords and tokens never serialized back.
- **Services** — `services/weather.py` (Open-Meteo client + DB cache + graceful failure), `services/recommendation.py` (explainable rule-based scoring for Pakistani crops/seasons with per-factor explanations and uncertainty note), `services/disease.py` (pluggable `DiseaseModelAdapter`; default adapter honestly returns `uncertain` — no fabricated diagnosis), `services/assistant.py` (OpenAI when key present, else local EN/Urdu rule-based answers), `services/reports.py` (CSV + reportlab PDF generation).

Security: user-level data isolation on every query (other users' resources return 404), RBAC (farmer/admin/expert), CORS allow-list from env, upload type/size validation with UUID filenames, audit logging on major mutations, secure error responses, rate limiting.

## Frontend layers (`frontend/src/`)

- `services/api.js` — Axios instance with `VITE_API_URL`, bearer-token injection, single-flight refresh on 401, logout on expired session.
- `context/` — AuthContext (Context API), LanguageContext (English/Urdu, `dir=rtl` for Urdu), ThemeContext (light/dark, persisted).
- `routes/` + `layouts/DashboardLayout.jsx` — protected routes, responsive sidebar + topbar shell.
- `components/` — Sidebar, Navbar, DashboardCard, DataTable, SearchBar, Pagination, Modal, FormInput, SelectInput, WeatherCard, ChartCard, LoadingSpinner, ErrorState, EmptyState, ConfirmationDialog, ProtectedRoute.
- `pages/` — one page per module; React Hook Form + Zod validation, TanStack Query server state, Recharts analytics, loading/error/empty states everywhere. No hardcoded business data.

## Data flow example

Farmer adds a farm with coordinates → stored under their user id → Dashboard requests `/dashboard/summary` + `/weather/current?farm_id=` → backend calls Open-Meteo, caches the reading in `weather_records`, returns it → if Open-Meteo is down, the last cached reading is returned with `source: "cache"` instead of an error page.

## Extension points

- Disease model: implement `DiseaseModelAdapter.predict()` with a TensorFlow/PyTorch model, set `DISEASE_MODEL_PATH`, evaluate on independent test data, and only then surface calibrated confidence.
- Recommendation ML: the rule-based engine is the explainable baseline; a validated ML model can be added behind the same response schema.
- Email: wire password-reset delivery to an email provider before public launch.
- Uploads: move disease images to object storage for durable hosting on serverless.
