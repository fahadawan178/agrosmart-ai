"""Open-Meteo weather integration with database caching fallback."""
import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.models import User, WeatherRecord

OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"

_CONDITIONS = {
    0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
    45: "Fog", 48: "Depositing rime fog",
    51: "Light drizzle", 53: "Moderate drizzle", 55: "Dense drizzle",
    56: "Light freezing drizzle", 57: "Dense freezing drizzle",
    61: "Slight rain", 63: "Moderate rain", 65: "Heavy rain",
    66: "Light freezing rain", 67: "Heavy freezing rain",
    71: "Slight snow", 73: "Moderate snow", 75: "Heavy snow", 77: "Snow grains",
    80: "Slight rain showers", 81: "Moderate rain showers",
    82: "Violent rain showers", 85: "Slight snow showers",
    86: "Heavy snow showers", 95: "Thunderstorm",
    96: "Thunderstorm with slight hail", 99: "Thunderstorm with heavy hail",
}


class WeatherUnavailable(Exception):
    pass


def condition_text(code) -> str:
    try:
        return _CONDITIONS.get(int(code), "Unknown")
    except (TypeError, ValueError):
        return "Unknown"


def fetch_open_meteo(latitude: float, longitude: float) -> dict:
    """Raw Open-Meteo forecast payload. Raises WeatherUnavailable on failure.

    Kept as a small module-level function so tests can monkeypatch it.
    """
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code",
        "hourly": "temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code",
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,weather_code",
        "forecast_days": 7,
        "timezone": "auto",
    }
    try:
        response = httpx.get(OPEN_METEO_URL, params=params, timeout=15.0)
        response.raise_for_status()
        return response.json()
    except Exception as exc:  # network, HTTP, or JSON errors
        raise WeatherUnavailable(str(exc)) from exc


def parse_current(payload: dict, latitude: float, longitude: float) -> dict:
    current = payload.get("current") or {}
    return {
        "latitude": payload.get("latitude", latitude),
        "longitude": payload.get("longitude", longitude),
        "temperature": current.get("temperature_2m"),
        "humidity": current.get("relative_humidity_2m"),
        "rainfall": current.get("precipitation"),
        "wind_speed": current.get("wind_speed_10m"),
        "condition": condition_text(current.get("weather_code")),
        "observed_at": current.get("time"),
        "source": "open-meteo",
    }


def parse_forecast(payload: dict, latitude: float, longitude: float) -> dict:
    daily = payload.get("daily") or {}
    dates = daily.get("time") or []

    def at(key, index):
        values = daily.get(key) or []
        return values[index] if index < len(values) else None

    daily_rows = [
        {
            "date": day,
            "temp_max": at("temperature_2m_max", i),
            "temp_min": at("temperature_2m_min", i),
            "rainfall": at("precipitation_sum", i),
            "wind_speed": at("wind_speed_10m_max", i),
            "condition": condition_text(at("weather_code", i)),
        }
        for i, day in enumerate(dates)
    ]
    hourly = payload.get("hourly") or {}
    hourly_rows = []
    for i, moment in enumerate(hourly.get("time") or []):
        def hat(key, index=i):
            values = hourly.get(key) or []
            return values[index] if index < len(values) else None

        hourly_rows.append({
            "time": moment,
            "temperature": hat("temperature_2m"),
            "humidity": hat("relative_humidity_2m"),
            "rainfall": hat("precipitation"),
            "wind_speed": hat("wind_speed_10m"),
            "condition": condition_text(hat("weather_code")),
        })
    return {
        "latitude": payload.get("latitude", latitude),
        "longitude": payload.get("longitude", longitude),
        "daily": daily_rows,
        "hourly": hourly_rows,
        "source": "open-meteo",
    }


def get_current_weather(db: Session, user: User, latitude: float, longitude: float,
                        farm_id: int | None = None) -> dict:
    try:
        payload = fetch_open_meteo(latitude, longitude)
    except WeatherUnavailable:
        cached = db.scalars(
            select(WeatherRecord)
            .where(WeatherRecord.user_id == user.id)
            .order_by(WeatherRecord.recorded_at.desc(), WeatherRecord.id.desc())
        ).first()
        if cached is None:
            raise
        return {
            "latitude": cached.latitude,
            "longitude": cached.longitude,
            "temperature": cached.temperature,
            "humidity": cached.humidity,
            "rainfall": cached.rainfall,
            "wind_speed": cached.wind_speed,
            "condition": cached.condition,
            "observed_at": cached.recorded_at.isoformat() if cached.recorded_at else None,
            "source": "cache",
        }
    result = parse_current(payload, latitude, longitude)
    db.add(WeatherRecord(
        user_id=user.id, farm_id=farm_id,
        latitude=result["latitude"], longitude=result["longitude"],
        temperature=result["temperature"], humidity=result["humidity"],
        rainfall=result["rainfall"], wind_speed=result["wind_speed"],
        condition=result["condition"], raw_json=payload,
    ))
    db.commit()
    return result


def get_forecast(latitude: float, longitude: float) -> dict:
    payload = fetch_open_meteo(latitude, longitude)
    return parse_forecast(payload, latitude, longitude)
