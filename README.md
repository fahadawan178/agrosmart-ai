# AgroSmart AI – Intelligent Agriculture Management Platform

A complete agriculture management web application for farmers in Pakistan: farms, fields, crops, live weather (Open-Meteo), explainable AI crop recommendations, plant disease screening (honest uncertain-result handling until a trained model is plugged in), irrigation planning, an Urdu/English AI farming assistant, expenses, harvests, and reports with CSV/PDF export.

## Technology

| Layer | Technology |
|---|---|
| Frontend | React.js (Vite), JavaScript ES6+, Tailwind CSS, React Router, Axios, TanStack Query, React Hook Form + Zod, Recharts, Lucide React |
| Backend | Python FastAPI, SQLAlchemy, Alembic, Pydantic, JWT (access + refresh), PBKDF2 password hashing |
| Database | PostgreSQL in production (via `DATABASE_URL`), SQLite fallback for local quick mode |
| AI | OpenAI API (optional, env key) with local rule-based fallback; explainable rule-based crop recommendation engine |
| Weather | Open-Meteo API (no key required) |
| Testing | Pytest |
| Hosting | Frontend: Vercel. Backend: Vercel or Render. Database: Neon PostgreSQL (free, no card) |

## Quick start (Windows, no Docker, no PostgreSQL needed)

1. Double-click `CHECK-TOOLS.bat` — confirms Python and Node.js are installed.
2. Double-click `1-START-BACKEND.bat` — creates a virtual environment, installs backend packages, creates `backend/.env` (SQLite quick mode), and starts the API at http://127.0.0.1:8000 (docs at http://127.0.0.1:8000/docs).
3. Double-click `2-START-FRONTEND.bat` — installs frontend packages if needed, creates `frontend/.env`, and starts the app at http://localhost:5173.
4. Open http://localhost:5173, register an account, and start adding your farm.

Step-by-step Roman Urdu guide: see `WINDOWS-LOCAL-RUN-GUIDE.md`.

## Manual setup (any OS)

Backend:

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate   |   macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # edit values; SQLite works out of the box
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Frontend:

```bash
cd frontend
npm install
cp .env.example .env        # VITE_API_URL=http://127.0.0.1:8000/api/v1
npm run dev                 # http://localhost:5173
npm run build               # production build into frontend/dist
```

Tests:

```bash
cd backend
python -m pytest tests/ -q
```

## Project structure

```
agrosmart-ai/
  CHECK-TOOLS.bat / 1-START-BACKEND.bat / 2-START-FRONTEND.bat
  WINDOWS-LOCAL-RUN-GUIDE.md
  docs/            DEPLOYMENT.md, API.md, ARCHITECTURE.md
  frontend/        React + Vite app (src/components, layouts, pages, routes,
                   hooks, context, services, utils, validations, styles)
  backend/         FastAPI app (app/api/v1/routers, core, database, models,
                   schemas, services, integrations), alembic/, tests/
```

## Environment variables

Backend (`backend/.env`, never commit): `DATABASE_URL`, `SECRET_KEY`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS`, `CORS_ORIGINS`, `OPENAI_API_KEY` (optional), `OPENAI_MODEL`, `ENVIRONMENT`, `UPLOAD_DIR`.

Frontend (`frontend/.env`): `VITE_API_URL` (e.g. `http://127.0.0.1:8000/api/v1` locally, `https://your-backend.vercel.app/api/v1` in production).

## Honest limitations

- **Plant disease screening:** no trained computer-vision model is bundled. The upload/validation/history pipeline is complete and a pluggable model adapter interface exists (`backend/app/services/disease.py`), but the default engine returns status `uncertain` with guidance to consult an agricultural expert. It never fabricates a disease name or confidence score. Plug in a TensorFlow/PyTorch model later via `DISEASE_MODEL_PATH` and the adapter.
- **AI assistant:** uses OpenAI when `OPENAI_API_KEY` is set on the backend; otherwise a local rule-based assistant answers common farming questions in English/Urdu. The key is never exposed to the frontend.
- **Crop recommendations** are explainable rule-based suitability scores for Pakistani crops/seasons. They are guidance, not a yield guarantee.
- **Password reset email** is not wired to an email provider; in non-production the reset token is returned by the API for testing. Connect an email service before public launch.

## Deployment

See `docs/DEPLOYMENT.md` — primary free no-card path: Vercel (frontend) + Vercel (backend) + Neon PostgreSQL. Render backend alternative also documented.
