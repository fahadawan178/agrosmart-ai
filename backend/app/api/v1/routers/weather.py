from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_owned_or_404
from app.database.session import get_db
from app.models.models import Farm, User
from app.services import weather as weather_service

router = APIRouter(prefix="/weather", tags=["weather"])


def _resolve_coordinates(db, user, farm_id, latitude, longitude):
    if farm_id is not None:
        farm = get_owned_or_404(db, Farm, farm_id, user, "Farm")
        if farm.latitude is None or farm.longitude is None:
            raise HTTPException(
                status_code=400,
                detail="This farm has no latitude/longitude saved. Add coordinates or pass latitude and longitude.",
            )
        return farm.latitude, farm.longitude, farm.id
    if latitude is None or longitude is None:
        raise HTTPException(
            status_code=400,
            detail="Provide farm_id or both latitude and longitude.",
        )
    return latitude, longitude, None


@router.get("/current")
def current_weather(farm_id: int | None = None, latitude: float | None = None,
                    longitude: float | None = None, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    lat, lon, resolved_farm_id = _resolve_coordinates(
        db, user, farm_id, latitude, longitude
    )
    try:
        return weather_service.get_current_weather(db, user, lat, lon, resolved_farm_id)
    except weather_service.WeatherUnavailable:
        raise HTTPException(
            status_code=502,
            detail="Weather service is unavailable and no cached weather record exists yet.",
        )


@router.get("/forecast")
def forecast(farm_id: int | None = None, latitude: float | None = None,
             longitude: float | None = None, db: Session = Depends(get_db),
             user: User = Depends(get_current_user)):
    lat, lon, _ = _resolve_coordinates(db, user, farm_id, latitude, longitude)
    try:
        return weather_service.get_forecast(lat, lon)
    except weather_service.WeatherUnavailable:
        raise HTTPException(
            status_code=502,
            detail="Weather service is unavailable. Please try again later.",
        )
