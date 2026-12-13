# AgroSmart AI — Frontend

React + Vite + Tailwind CSS (v3) single-page app for the AgroSmart AI agriculture platform.

## Run locally

```bash
npm install
cp .env.example .env   # set VITE_API_URL to your backend, e.g. http://127.0.0.1:8000/api/v1
npm run dev            # http://localhost:5173
```

## Build / deploy

```bash
npm run build          # outputs dist/
npm run preview
```

On Vercel, set the root directory to `frontend/` and add the `VITE_API_URL`
environment variable pointing at the deployed backend (`.../api/v1`).
`vercel.json` already rewrites all routes to `index.html` for SPA routing.

## Notes

- Auth uses Bearer access tokens with a single automatic refresh attempt on 401.
- English/Urdu toggle switches UI language and RTL direction; dark mode is persisted.
- All data comes from the API — pages show real loading, error and empty states.
