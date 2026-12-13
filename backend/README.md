# AgroSmart AI — Backend

FastAPI + SQLAlchemy 2.x + Pydantic v2 API for the AgroSmart AI agriculture
platform. All business data is stored in the database (PostgreSQL in
production via `DATABASE_URL`, SQLite fallback for local quick mode); there is
no hardcoded/demo business data.

## Run locally

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # adjust values; set a real SECRET_KEY
uvicorn main:app --reload --port 8000
```

Then open http://localhost:8000/docs. Health check: `GET /health`.
All API routes live under `/api/v1`.

Tables are created automatically on startup (SQLite quick mode). For managed
PostgreSQL deployments, Alembic is configured:

```bash
alembic upgrade head
```

## Environment variables

See `.env.example`: `DATABASE_URL`, `SECRET_KEY`,
`ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS`, `CORS_ORIGINS`,
`OPENAI_API_KEY`, `OPENAI_MODEL`, `ENVIRONMENT`, `UPLOAD_DIR`,
`DISEASE_MODEL_PATH`.

Notes:

- Without `OPENAI_API_KEY`, the assistant uses built-in local rule-based
  replies (English/Urdu). With a key, it calls OpenAI and falls back to local
  rules on failure.
- Weather uses the free Open-Meteo API; current conditions are cached in the
  database and served from cache if the API is unreachable.
- Disease scans have no trained model bundled: uploads are stored and returned
  with an honest `uncertain` status plus expert-consultation guidance. The
  adapter interface in `app/services/disease.py` is the integration point for
  a future model.
- `POST /auth/forgot-password` returns `reset_token` in the response only when
  `ENVIRONMENT` is not `production` (no email service is bundled); in
  production the token is never exposed.

## Tests

```bash
cd backend
pytest -q
```

## Deployment (Vercel)

`backend/main.py` exposes `app` and `backend/vercel.json` routes all traffic
to it. Set the environment variables above in the Vercel project, including a
PostgreSQL `DATABASE_URL` (e.g. Neon) and `ENVIRONMENT=production`.
