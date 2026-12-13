"""End-to-end API tests against a temporary SQLite database."""
import os
import tempfile
import uuid

_TMP = tempfile.mkdtemp(prefix="agrosmart-test-")
os.environ["DATABASE_URL"] = f"sqlite:///{_TMP}/test.db"
os.environ["UPLOAD_DIR"] = f"{_TMP}/uploads"
os.environ["SECRET_KEY"] = "test-secret-key"
os.environ["ENVIRONMENT"] = "development"
os.environ["OPENAI_API_KEY"] = ""

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.database.session import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from app.models.models import User  # noqa: E402
from app.services import weather as weather_service  # noqa: E402

client = TestClient(app)
API = "/api/v1"


def register(name="Test Farmer", password="secret123"):
    email = f"user-{uuid.uuid4().hex[:10]}@example.com"
    response = client.post(f"{API}/auth/register", json={
        "name": name, "email": email, "password": password, "language": "en",
    })
    assert response.status_code == 201, response.text
    data = response.json()
    headers = {"Authorization": f"Bearer {data['access_token']}"}
    return data, headers, email, password


def make_farm(headers, **overrides):
    payload = {"name": "Green Farm", "location": "Bahawalpur",
               "latitude": 29.3956, "longitude": 71.6836, "size_acres": 12.5,
               "soil_type": "loam", "irrigation_source": "tubewell"}
    payload.update(overrides)
    response = client.post(f"{API}/farms", json=payload, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def make_field(headers, farm_id, **overrides):
    payload = {"farm_id": farm_id, "name": "Field A", "area_acres": 5,
               "soil_ph": 6.8, "soil_type": "loam"}
    payload.update(overrides)
    response = client.post(f"{API}/fields", json=payload, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def fake_open_meteo(latitude, longitude):
    return {
        "latitude": latitude, "longitude": longitude,
        "current": {"time": "2026-12-13T10:00", "temperature_2m": 24.5,
                    "relative_humidity_2m": 55, "precipitation": 0.0,
                    "wind_speed_10m": 8.2, "weather_code": 1},
        "hourly": {"time": ["2026-12-13T10:00"], "temperature_2m": [24.5],
                   "relative_humidity_2m": [55], "precipitation": [0.0],
                   "wind_speed_10m": [8.2], "weather_code": [1]},
        "daily": {"time": ["2026-12-13", "2026-12-14", "2026-12-15"],
                  "temperature_2m_max": [27, 28, 26],
                  "temperature_2m_min": [12, 13, 11],
                  "precipitation_sum": [8.0, 6.0, 0.0],
                  "wind_speed_10m_max": [14, 12, 10],
                  "weather_code": [61, 63, 0]},
    }


def set_role(user_id, role):
    with SessionLocal() as db:
        user = db.get(User, user_id)
        user.role = role
        db.commit()


# ---- Health / auth ----
def test_health_and_root():
    assert client.get("/health").json() == {"status": "ok"}
    root = client.get("/").json()
    assert root["service"] == "AgroSmart AI API"


def test_register_login_me():
    data, headers, email, password = register()
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == email
    assert data["user"]["role"] == "farmer"

    duplicate = client.post(f"{API}/auth/register", json={
        "name": "Dup", "email": email, "password": password})
    assert duplicate.status_code == 409

    login = client.post(f"{API}/auth/login",
                        json={"email": email, "password": password})
    assert login.status_code == 200
    assert login.json()["access_token"]

    wrong = client.post(f"{API}/auth/login",
                        json={"email": email, "password": "wrong-password"})
    assert wrong.status_code == 401

    me = client.get(f"{API}/auth/me", headers=headers)
    assert me.status_code == 200 and me.json()["email"] == email
    assert client.get(f"{API}/auth/me").status_code == 401


def test_refresh_rotation_and_logout_revoke():
    data, _, _, _ = register()
    refreshed = client.post(f"{API}/auth/refresh",
                            json={"refresh_token": data["refresh_token"]})
    assert refreshed.status_code == 200
    new_refresh = refreshed.json()["refresh_token"]
    assert new_refresh != data["refresh_token"]
    # Old token was rotated/revoked.
    reuse = client.post(f"{API}/auth/refresh",
                        json={"refresh_token": data["refresh_token"]})
    assert reuse.status_code == 401
    # Logout revokes the current token.
    logout = client.post(f"{API}/auth/logout", json={"refresh_token": new_refresh})
    assert logout.status_code == 200
    after = client.post(f"{API}/auth/refresh", json={"refresh_token": new_refresh})
    assert after.status_code == 401


def test_forgot_and_reset_password():
    _, _, email, _ = register(password="old-password")
    forgot = client.post(f"{API}/auth/forgot-password", json={"email": email})
    assert forgot.status_code == 200
    token = forgot.json()["reset_token"]  # dev convenience, non-production
    reset = client.post(f"{API}/auth/reset-password",
                        json={"token": token, "new_password": "new-password"})
    assert reset.status_code == 200
    assert client.post(f"{API}/auth/login",
                       json={"email": email, "password": "old-password"}).status_code == 401
    assert client.post(f"{API}/auth/login",
                       json={"email": email, "password": "new-password"}).status_code == 200
    # Token cannot be reused.
    again = client.post(f"{API}/auth/reset-password",
                        json={"token": token, "new_password": "another-pass"})
    assert again.status_code == 400


def test_user_update_and_delete():
    data, headers, _, _ = register()
    updated = client.put(f"{API}/users/me", headers=headers,
                         json={"name": "Renamed", "language": "ur", "theme": "dark",
                               "notification_preferences": {"weather": True}})
    assert updated.status_code == 200
    assert updated.json()["name"] == "Renamed"
    assert updated.json()["notification_preferences"] == {"weather": True}
    deleted = client.delete(f"{API}/users/me", headers=headers)
    assert deleted.status_code == 200
    assert client.get(f"{API}/auth/me", headers=headers).status_code == 401


def test_admin_rbac():
    admin_data, admin_headers, _, _ = register(name="Admin")
    farmer_data, farmer_headers, _, _ = register(name="Farmer")
    assert client.get(f"{API}/users", headers=farmer_headers).status_code == 403
    set_role(admin_data["user"]["id"], "admin")
    users = client.get(f"{API}/users", headers=admin_headers)
    assert users.status_code == 200
    assert any(u["id"] == farmer_data["user"]["id"] for u in users.json())
    promoted = client.put(f"{API}/users/{farmer_data['user']['id']}/role",
                          headers=admin_headers, json={"role": "expert"})
    assert promoted.status_code == 200 and promoted.json()["role"] == "expert"
    assert client.put(f"{API}/users/{farmer_data['user']['id']}/role",
                      headers=farmer_headers,
                      json={"role": "admin"}).status_code == 403


# ---- Farms / fields / crops + isolation ----
def test_farm_field_crop_crud():
    _, headers, _, _ = register()
    farm = make_farm(headers)
    assert client.get(f"{API}/farms", headers=headers).json()[0]["id"] == farm["id"]
    updated = client.put(f"{API}/farms/{farm['id']}", headers=headers,
                         json={"size_acres": 20})
    assert updated.json()["size_acres"] == 20

    field = make_field(headers, farm["id"])
    filtered = client.get(f"{API}/fields?farm_id={farm['id']}", headers=headers)
    assert [f["id"] for f in filtered.json()] == [field["id"]]

    variety = client.post(f"{API}/crops/varieties", headers=headers,
                          json={"name": "Punjab-2011", "category": "wheat"})
    assert variety.status_code == 201
    varieties = client.get(f"{API}/crops/varieties", headers=headers)
    assert any(v["id"] == variety.json()["id"] for v in varieties.json())

    crop = client.post(f"{API}/crops", headers=headers, json={
        "field_id": field["id"], "variety_id": variety.json()["id"],
        "name": "Wheat", "category": "cereal", "planting_date": "2026-11-15",
        "expected_harvest_date": "2027-04-15", "status": "growing"})
    assert crop.status_code == 201, crop.text
    crop_id = crop.json()["id"]
    by_status = client.get(f"{API}/crops?field_id={field['id']}&status=growing",
                           headers=headers)
    assert [c["id"] for c in by_status.json()] == [crop_id]
    crop_update = client.put(f"{API}/crops/{crop_id}", headers=headers,
                             json={"growth_stage": "tillering"})
    assert crop_update.json()["growth_stage"] == "tillering"
    assert client.delete(f"{API}/crops/{crop_id}", headers=headers).status_code == 200
    assert client.get(f"{API}/crops/{crop_id}", headers=headers).status_code == 404
    assert client.delete(f"{API}/fields/{field['id']}", headers=headers).status_code == 200
    assert client.delete(f"{API}/farms/{farm['id']}", headers=headers).status_code == 200


def test_data_isolation_between_users():
    _, headers_a, _, _ = register(name="User A")
    _, headers_b, _, _ = register(name="User B")
    farm = make_farm(headers_a)
    field = make_field(headers_a, farm["id"])
    assert client.get(f"{API}/farms/{farm['id']}", headers=headers_b).status_code == 404
    assert client.put(f"{API}/farms/{farm['id']}", headers=headers_b,
                      json={"name": "Hijacked"}).status_code == 404
    assert client.delete(f"{API}/farms/{farm['id']}", headers=headers_b).status_code == 404
    assert client.get(f"{API}/farms", headers=headers_b).json() == []
    # B cannot attach a field to A's farm.
    assert client.post(f"{API}/fields", headers=headers_b,
                       json={"farm_id": farm["id"], "name": "Nope"}).status_code == 404
    assert client.get(f"{API}/fields/{field['id']}", headers=headers_b).status_code == 404


# ---- Weather ----
def test_weather_current_and_forecast_mocked(monkeypatch):
    monkeypatch.setattr(weather_service, "fetch_open_meteo", fake_open_meteo)
    _, headers, _, _ = register()
    farm = make_farm(headers)
    current = client.get(f"{API}/weather/current?farm_id={farm['id']}", headers=headers)
    assert current.status_code == 200, current.text
    body = current.json()
    assert body["temperature"] == 24.5 and body["source"] == "open-meteo"
    assert body["condition"] == "Mainly clear"

    by_coords = client.get(f"{API}/weather/current?latitude=29.4&longitude=71.68",
                           headers=headers)
    assert by_coords.status_code == 200

    forecast = client.get(f"{API}/weather/forecast?farm_id={farm['id']}", headers=headers)
    assert forecast.status_code == 200
    daily = forecast.json()["daily"]
    assert len(daily) == 3 and daily[0]["rainfall"] == 8.0
    assert daily[0]["condition"] == "Slight rain"

    missing = client.get(f"{API}/weather/current", headers=headers)
    assert missing.status_code == 400


def test_weather_cache_fallback_and_502(monkeypatch):
    _, headers, _, _ = register()
    # No cache yet and API down -> 502.
    def failing(latitude, longitude):
        raise weather_service.WeatherUnavailable("down")

    monkeypatch.setattr(weather_service, "fetch_open_meteo", failing)
    response = client.get(f"{API}/weather/current?latitude=29.4&longitude=71.68",
                          headers=headers)
    assert response.status_code == 502
    # Populate cache, then API down -> cached record.
    monkeypatch.setattr(weather_service, "fetch_open_meteo", fake_open_meteo)
    assert client.get(f"{API}/weather/current?latitude=29.4&longitude=71.68",
                      headers=headers).status_code == 200
    monkeypatch.setattr(weather_service, "fetch_open_meteo", failing)
    cached = client.get(f"{API}/weather/current?latitude=29.4&longitude=71.68",
                        headers=headers)
    assert cached.status_code == 200 and cached.json()["source"] == "cache"


# ---- Recommendations ----
def test_recommendation_scored_explained_and_history():
    _, headers, _, _ = register()
    response = client.post(f"{API}/recommendations", headers=headers, json={
        "soil_type": "loam", "soil_ph": 6.8, "temperature": 20, "humidity": 55,
        "rainfall_mm": 450, "irrigation_available": True,
        "location": "Bahawalpur", "season": "rabi"})
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["uncertainty_note"]
    results = body["results"]
    assert len(results) == 12
    scores = [r["score"] for r in results]
    assert scores == sorted(scores, reverse=True)
    assert all(0 <= s <= 100 for s in scores)
    top = results[0]
    assert top["crop"] in ("Wheat", "Mustard", "Chickpea", "Maize", "Onion", "Tomato")
    assert top["explanation"] and top["reasons"] and "suitability" in top

    history = client.get(f"{API}/recommendations", headers=headers)
    assert history.json()[0]["id"] == body["id"]
    single = client.get(f"{API}/recommendations/{body['id']}", headers=headers)
    assert single.status_code == 200
    _, other_headers, _, _ = register()
    assert client.get(f"{API}/recommendations/{body['id']}",
                      headers=other_headers).status_code == 404


# ---- Disease scans ----
def test_disease_scan_upload_uncertain_and_invalid():
    _, headers, _, _ = register()
    response = client.post(
        f"{API}/disease-scans", headers=headers,
        files={"file": ("leaf.jpg", b"\xff\xd8\xff\xe0fake-jpeg", "image/jpeg")},
        data={"crop_name": "Wheat"})
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["status"] == "uncertain"
    assert body["possible_disease"] is None and body["confidence"] is None
    assert "expert" in body["guidance"].lower()

    invalid = client.post(
        f"{API}/disease-scans", headers=headers,
        files={"file": ("notes.txt", b"hello", "text/plain")})
    assert invalid.status_code == 400

    scans = client.get(f"{API}/disease-scans", headers=headers)
    assert len(scans.json()) == 1
    deleted = client.delete(f"{API}/disease-scans/{body['id']}", headers=headers)
    assert deleted.status_code == 200
    assert client.get(f"{API}/disease-scans", headers=headers).json() == []


def test_disease_scan_expert_can_list_all():
    _, farmer_headers, _, _ = register()
    client.post(f"{API}/disease-scans", headers=farmer_headers,
                files={"file": ("leaf.png", b"\x89PNGfake", "image/png")},
                data={"crop_name": "Cotton"})
    expert_data, expert_headers, _, _ = register()
    assert client.get(f"{API}/disease-scans", headers=expert_headers).json() == []
    set_role(expert_data["user"]["id"], "expert")
    all_scans = client.get(f"{API}/disease-scans", headers=expert_headers)
    assert len(all_scans.json()) >= 1


# ---- Irrigation ----
def test_irrigation_plan_record_alerts_notifications(monkeypatch):
    monkeypatch.setattr(weather_service, "fetch_open_meteo", fake_open_meteo)
    _, headers, _, _ = register()
    farm = make_farm(headers)
    field = make_field(headers, farm["id"])

    plan = client.post(f"{API}/irrigation/plans", headers=headers, json={
        "field_id": field["id"], "scheduled_date": "2026-12-20",
        "water_quantity_liters": 5000, "method": "furrow"})
    assert plan.status_code == 201, plan.text
    assert client.get(f"{API}/irrigation/plans", headers=headers).json()
    updated = client.put(f"{API}/irrigation/plans/{plan.json()['id']}",
                         headers=headers, json={"status": "completed"})
    assert updated.json()["status"] == "completed"

    record = client.post(f"{API}/irrigation/records", headers=headers, json={
        "field_id": field["id"], "irrigation_date": "2026-12-13",
        "water_quantity_liters": 4500, "method": "furrow"})
    assert record.status_code == 201
    assert client.get(f"{API}/irrigation/records", headers=headers).json()

    alerts = client.get(f"{API}/irrigation/alerts?farm_id={farm['id']}",
                        headers=headers)
    assert alerts.status_code == 200
    # 8 + 6 = 14 mm expected in next 2 days -> delay irrigation.
    assert alerts.json()["alerts"][0]["type"] == "delay_irrigation"

    notifications = client.get(f"{API}/notifications", headers=headers)
    assert len(notifications.json()) >= 2
    first_id = notifications.json()[0]["id"]
    read = client.put(f"{API}/notifications/{first_id}/read", headers=headers)
    assert read.json()["is_read"] is True
    assert client.put(f"{API}/notifications/read-all", headers=headers).status_code == 200
    remaining = client.get(f"{API}/notifications", headers=headers).json()
    assert all(n["is_read"] for n in remaining)

    assert client.delete(f"{API}/irrigation/plans/{plan.json()['id']}",
                         headers=headers).status_code == 200
    assert client.delete(f"{API}/irrigation/records/{record.json()['id']}",
                         headers=headers).status_code == 200


def test_irrigation_alerts_graceful_without_weather(monkeypatch):
    def failing(latitude, longitude):
        raise weather_service.WeatherUnavailable("down")

    monkeypatch.setattr(weather_service, "fetch_open_meteo", failing)
    _, headers, _, _ = register()
    farm = make_farm(headers)
    alerts = client.get(f"{API}/irrigation/alerts?farm_id={farm['id']}",
                        headers=headers)
    assert alerts.status_code == 200
    assert alerts.json()["alerts"] == [] and alerts.json()["note"]


# ---- Expenses / harvests ----
def test_expenses_and_monthly_summary():
    _, headers, _, _ = register()
    farm = make_farm(headers)
    for category, amount, day in [("seed", 10000, "2026-12-01"),
                                  ("fertilizer", 15000, "2026-12-10"),
                                  ("seed", 5000, "2026-11-05")]:
        response = client.post(f"{API}/expenses", headers=headers, json={
            "farm_id": farm["id"], "category": category, "amount": amount,
            "expense_date": day, "description": category})
        assert response.status_code == 201, response.text
    seeds = client.get(f"{API}/expenses?category=seed", headers=headers)
    assert len(seeds.json()) == 2
    summary = client.get(f"{API}/expenses/summary/monthly", headers=headers)
    assert summary.status_code == 200
    months = {entry["month"]: entry for entry in summary.json()}
    assert months["2026-12"]["total"] == 25000
    assert months["2026-12"]["by_category"]["fertilizer"] == 15000
    assert months["2026-11"]["total"] == 5000
    bad = client.post(f"{API}/expenses", headers=headers, json={
        "category": "unknown", "amount": 1, "expense_date": "2026-12-01"})
    assert bad.status_code == 422


def test_harvests_and_analytics():
    _, headers, _, _ = register()
    farm = make_farm(headers)
    field = make_field(headers, farm["id"])
    for crop_name, quantity, day in [("Wheat", 2000, "2026-04-20"),
                                     ("Wheat", 1000, "2026-04-25"),
                                     ("Cotton", 800, "2026-10-10")]:
        response = client.post(f"{API}/harvests", headers=headers, json={
            "field_id": field["id"], "crop_name": crop_name,
            "harvest_date": day, "quantity": quantity, "unit": "kg"})
        assert response.status_code == 201, response.text
    analytics = client.get(f"{API}/harvests/analytics", headers=headers)
    assert analytics.status_code == 200
    body = analytics.json()
    assert body["total_quantity_by_unit"]["kg"] == 3800
    wheat = next(c for c in body["by_crop"] if c["crop_name"] == "Wheat")
    assert wheat["total"] == 3000 and wheat["count"] == 2
    assert any(m["month"] == "2026-04" for m in body["monthly"])


# ---- Assistant ----
def test_assistant_local_english_urdu_and_history():
    _, headers, _, _ = register()
    english = client.post(f"{API}/assistant/chat", headers=headers, json={
        "message": "When should I sow wheat?", "language": "en"})
    assert english.status_code == 200, english.text
    body = english.json()
    assert body["source"] == "local" and "rabi" in body["reply"].lower()
    conversation_id = body["conversation_id"]

    urdu = client.post(f"{API}/assistant/chat", headers=headers, json={
        "message": "گندم کب بوئی جاتی ہے؟", "language": "ur",
        "conversation_id": conversation_id})
    assert urdu.status_code == 200
    assert urdu.json()["conversation_id"] == conversation_id
    assert any("\u0600" <= ch <= "\u06ff" for ch in urdu.json()["reply"])

    roman = client.post(f"{API}/assistant/chat", headers=headers, json={
        "message": "kapas mein keera lag gaya hai", "language": "en"})
    assert roman.status_code == 200 and roman.json()["reply"]

    conversations = client.get(f"{API}/assistant/conversations", headers=headers)
    assert len(conversations.json()) == 2
    detail = client.get(f"{API}/assistant/conversations/{conversation_id}",
                        headers=headers)
    assert len(detail.json()["messages"]) == 4
    _, other_headers, _, _ = register()
    assert client.get(f"{API}/assistant/conversations/{conversation_id}",
                      headers=other_headers).status_code == 404
    assert client.delete(f"{API}/assistant/conversations/{conversation_id}",
                         headers=headers).status_code == 200


# ---- Dashboard / reports ----
def test_dashboard_summary():
    _, headers, _, _ = register()
    farm = make_farm(headers)
    field = make_field(headers, farm["id"])
    client.post(f"{API}/crops", headers=headers, json={
        "field_id": field["id"], "name": "Wheat", "status": "growing"})
    client.post(f"{API}/expenses", headers=headers, json={
        "farm_id": farm["id"], "category": "seed", "amount": 10000,
        "expense_date": "2026-12-01"})
    client.post(f"{API}/harvests", headers=headers, json={
        "field_id": field["id"], "crop_name": "Wheat",
        "harvest_date": "2026-04-20", "quantity": 2000, "unit": "kg"})
    summary = client.get(f"{API}/dashboard/summary", headers=headers)
    assert summary.status_code == 200, summary.text
    body = summary.json()
    assert body["total_farms"] == 1 and body["total_fields"] == 1
    assert body["active_crops"] == 1
    assert body["total_expenses"] == 10000
    assert body["total_harvest_quantity"] == 2000
    assert body["expense_by_category"]["seed"] == 10000
    assert body["crop_status_counts"]["growing"] == 1
    assert body["recent_activities"]
    assert body["notifications_unread"] == 0


def test_reports_summary_csv_pdf():
    _, headers, _, _ = register()
    farm = make_farm(headers)
    client.post(f"{API}/expenses", headers=headers, json={
        "farm_id": farm["id"], "category": "fertilizer", "amount": 15000,
        "expense_date": "2026-12-10", "description": "Urea"})
    client.post(f"{API}/harvests", headers=headers, json={
        "crop_name": "Wheat", "harvest_date": "2026-04-20",
        "quantity": 2000, "unit": "kg"})

    summary = client.get(f"{API}/reports/summary", headers=headers)
    assert summary.status_code == 200
    assert summary.json()["expenses"]["total"] == 15000
    assert summary.json()["harvests"]["by_crop"][0]["crop_name"] == "Wheat"

    csv_response = client.get(f"{API}/reports/export.csv?report_type=expenses",
                              headers=headers)
    assert csv_response.status_code == 200
    assert "text/csv" in csv_response.headers["content-type"]
    assert "attachment" in csv_response.headers["content-disposition"]
    assert "fertilizer" in csv_response.text and "15000" in csv_response.text

    for report_type in ("harvests", "irrigation", "crops", "farms"):
        response = client.get(f"{API}/reports/export.csv?report_type={report_type}",
                              headers=headers)
        assert response.status_code == 200, report_type

    pdf_response = client.get(f"{API}/reports/export.pdf?report_type=summary",
                              headers=headers)
    assert pdf_response.status_code == 200
    assert "application/pdf" in pdf_response.headers["content-type"]
    assert pdf_response.content.startswith(b"%PDF")
    for report_type in ("expenses", "harvests"):
        response = client.get(f"{API}/reports/export.pdf?report_type={report_type}",
                              headers=headers)
        assert response.content.startswith(b"%PDF")

    assert client.get(f"{API}/reports/export.csv?report_type=bogus",
                      headers=headers).status_code == 400
    assert client.get(f"{API}/reports/export.pdf?report_type=bogus",
                      headers=headers).status_code == 400
