# AgroSmart AI — API Reference

Base URL: `http://127.0.0.1:8000/api/v1` locally. Interactive docs: `http://127.0.0.1:8000/docs` (Swagger) and `/redoc`.
Health: `GET /health` → `{"status":"ok"}` (outside `/api/v1`).

Authentication: `Authorization: Bearer <access_token>` on all endpoints except register/login/refresh/forgot/reset. Access tokens expire (default 60 min); use the refresh token to rotate. Roles: `farmer`, `admin`, `expert`. Users only ever see their own data (admin can list users; expert can read all disease scans).

## Auth — `/auth`
| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/auth/register` | name, email, password, phone?, language? | 201, returns token pair + user |
| POST | `/auth/login` | email, password | Returns token pair + user. Rate limited |
| POST | `/auth/refresh` | refresh_token | Rotates: old refresh token revoked |
| POST | `/auth/logout` | refresh_token | Revokes refresh token |
| POST | `/auth/forgot-password` | email | Reset token returned only when `ENVIRONMENT != production` |
| POST | `/auth/reset-password` | token, new_password | Single-use, expiring token |
| GET | `/auth/me` | — | Current user |

## Users — `/users`
`PUT /users/me` (name, phone, language, theme, notification_preferences), `DELETE /users/me`, `GET /users` (admin), `PUT /users/{id}/role` (admin).

## Farms / Fields / Crops
- `POST/GET /farms`, `GET/PUT/DELETE /farms/{id}` — name, location, latitude, longitude, size_acres, soil_type, irrigation_source.
- `POST/GET /fields?farm_id=`, `GET/PUT/DELETE /fields/{id}` — farm_id, name, area_acres, soil_ph, soil_type, water_availability, notes.
- `POST/GET /crops?field_id=&status=`, `GET/PUT/DELETE /crops/{id}` — field_id, name, category, planting_date, expected_harvest_date, growth_stage, status, notes.
- `GET/POST /crops/varieties` — name, category.

## Weather — `/weather` (Open-Meteo, no key)
- `GET /weather/current?farm_id=` or `?latitude=&longitude=` → temperature, humidity, rainfall, wind_speed, condition, observed_at, source (`open-meteo` or `cache` on API failure).
- `GET /weather/forecast?...` → 7-day daily forecast (temp max/min, rainfall, wind, condition).

## AI Crop Recommendation — `/recommendations`
- `POST /recommendations` — soil_type, soil_ph, temperature, humidity, rainfall_mm, irrigation_available, location, season (`rabi`/`kharif`/`zaid`/`year_round`) → ranked crops with 0–100 suitability score, explanation, reasons, cautions, and an uncertainty note. Guidance only, never a yield guarantee.
- `GET /recommendations`, `GET /recommendations/{id}` — history.

## Plant Disease Screening — `/disease-scans`
- `POST /disease-scans` (multipart: file jpg/jpeg/png/webp ≤ 5 MB, crop_name?) → scan with status. Default engine returns `uncertain` with expert-consultation guidance; no fabricated disease/confidence.
- `GET /disease-scans`, `GET /disease-scans/{id}`, `DELETE /disease-scans/{id}`.

## Irrigation — `/irrigation`
- CRUD `/irrigation/plans` (field_id, crop_id?, scheduled_date, water_quantity_liters, method, status, notes).
- CRUD `/irrigation/records` (field_id, crop_id?, irrigation_date, water_quantity_liters, method, notes).
- `GET /irrigation/alerts?farm_id=` — weather-based alerts (delay if heavy rain expected, irrigate if hot/dry).

## Expenses / Harvests
- CRUD `/expenses?category=` (seed/fertilizer/labor/irrigation/equipment/other, amount, expense_date, description, farm_id?).
- `GET /expenses/summary/monthly` → per-month totals + category breakdown.
- CRUD `/harvests` (crop_name, harvest_date, quantity, unit, field_id?, crop_id?, notes).
- `GET /harvests/analytics` → totals by crop/unit and monthly series from recorded data only.

## AI Assistant — `/assistant`
- `POST /assistant/chat` — message, language (`en`/`ur`), conversation_id? → reply + source (`openai` if key configured, else `local` rule-based). Rate limited. History saved.
- `GET /assistant/conversations`, `GET /assistant/conversations/{id}`, `DELETE /assistant/conversations/{id}`.

## Dashboard / Reports / Notifications
- `GET /dashboard/summary` — totals, expense-by-category, crop status counts, recent activity, upcoming irrigation, unread notifications.
- `GET /reports/summary` — farm/crop/expense/harvest/irrigation aggregates.
- `GET /reports/export.csv?report_type=expenses|harvests|irrigation|crops|farms` — CSV download.
- `GET /reports/export.pdf?report_type=summary|expenses|harvests` — PDF download.
- `GET /notifications`, `PUT /notifications/{id}/read`, `PUT /notifications/read-all`.

## Errors
Standard HTTP codes with `{"detail": "..."}`. 401 unauthenticated/expired, 403 wrong role, 404 not found or not owned, 413 file too large, 422 validation, 429 rate limited, 502 weather provider unavailable with no cache.
