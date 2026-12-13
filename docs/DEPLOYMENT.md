# AgroSmart AI — Deployment Guide

Two paths are documented:

- **Path A (primary, free, no card):** Vercel frontend + Vercel backend + Neon PostgreSQL.
- **Path B (alternative):** Vercel frontend + Render backend + Neon/Render PostgreSQL. Note: Render may ask for a payment card on some accounts/plans — Path A avoids that entirely.

Never commit `.env` files. All secrets go into the hosting dashboards only.

---

## Path A — Vercel + Vercel + Neon (recommended)

### A1. Database — Neon PostgreSQL (free, no card)

1. Create a free account at neon.tech and create a project (e.g. `agrosmart-ai`).
2. Copy the connection string. It looks like `postgresql://user:password@ep-xxxx.aws.neon.tech/dbname?sslmode=require`. Keep it private — it goes only into Vercel env vars.

### A2. Backend — Vercel project 1

1. Push this project to a GitHub repository (upload through the GitHub website if you prefer; `.gitignore` already excludes `.env`, `node_modules`, and databases).
2. In Vercel: **Add New → Project**, import the repo.
3. **Root Directory:** `backend`. Framework preset: **FastAPI** (or Other — `backend/vercel.json` + `backend/main.py` handle routing).
4. Add Environment Variables (Production):

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | Neon connection string from A1 |
   | `SECRET_KEY` | A long random string you generate yourself (never share it) |
   | `ENVIRONMENT` | `production` |
   | `CORS_ORIGINS` | Your frontend URL (fill after A3, e.g. `https://agrosmart-ai.vercel.app`) |
   | `OPENAI_API_KEY` | Optional — only if you want the smart AI assistant |
   | `OPENAI_MODEL` | Optional, default `gpt-4o-mini` |
   | `ACCESS_TOKEN_EXPIRE_MINUTES` | Optional, default `60` |
   | `REFRESH_TOKEN_EXPIRE_DAYS` | Optional, default `30` |

5. Deploy. Open `https://<your-backend>.vercel.app/health` — it must return `{"status":"ok"}`. Tables are created automatically on first startup; for schema changes later, run Alembic migrations (see below).
6. Note: disease-scan image uploads on Vercel use ephemeral storage — files may not persist between deployments. For permanent image storage, move uploads to object storage (e.g. Vercel Blob / S3) before public launch. Scan records in the database do persist.

### A3. Frontend — Vercel project 2

1. **Add New → Project**, import the same repo again.
2. **Root Directory:** `frontend`. Framework preset: **Vite**.
3. Environment Variable: `VITE_API_URL` = `https://<your-backend>.vercel.app/api/v1` (as a normal Config variable, not a Secret — Vite needs it at build time).
4. Deploy. `frontend/vercel.json` provides SPA rewrites so React Router paths work on refresh.

### A4. Connect CORS and verify

1. Go back to the backend project → Settings → Environment Variables → set `CORS_ORIGINS` to the exact frontend URL (no trailing slash). Redeploy the backend.
2. Open the frontend URL, register a new account, add a farm, and confirm the dashboard loads your data. That proves frontend → backend → Neon are connected.

---

## Path B — Render backend (alternative)

`render.yaml` at the project root defines the backend web service.

1. Render dashboard → **New → Blueprint** (or Web Service), connect the repo.
2. Root directory `backend`, build command `pip install -r requirements.txt`, start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
3. Set the same env vars as A2 (use Neon for `DATABASE_URL` — Render's free PostgreSQL expires after 30 days).
4. Health check path: `/health`.
5. Frontend stays on Vercel as in A3, with `VITE_API_URL=https://<your-service>.onrender.com/api/v1`, and backend `CORS_ORIGINS` set to the frontend URL.

Free Render services sleep when idle; the first request after sleep can take ~30–60 seconds.

---

## Database migrations (Alembic)

The app creates tables on startup for convenience. For controlled production schema changes use Alembic from `backend/`:

```bash
# DATABASE_URL must point at the target database
alembic upgrade head          # apply migrations
alembic revision --autogenerate -m "describe change"   # after model changes
```

## Production readiness checklist

- [ ] `SECRET_KEY` is a long random value, set only in the hosting dashboard
- [ ] `ENVIRONMENT=production` (disables dev reset-token exposure)
- [ ] `CORS_ORIGINS` contains only your real frontend origin(s)
- [ ] `DATABASE_URL` points to Neon PostgreSQL (not SQLite) in production
- [ ] No `.env` file committed to GitHub (check the repo)
- [ ] `/health` returns `{"status":"ok"}` on the deployed backend
- [ ] Register → login → add farm works on the live frontend
- [ ] Weather loads for a farm with latitude/longitude
- [ ] CSV and PDF report downloads work
- [ ] `OPENAI_API_KEY` set only if you accept OpenAI usage costs; assistant works without it (local mode)
- [ ] Disease screening understood as screening-only (`uncertain` until a trained model is plugged in)
- [ ] Password-reset email provider connected before public launch (currently token-based)
- [ ] Upload storage moved to object storage if disease images must persist on Vercel
- [ ] Backups: Neon point-in-time restore / branch before risky migrations
