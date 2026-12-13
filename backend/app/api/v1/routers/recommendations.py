from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import audit, get_current_user, get_owned_or_404
from app.database.session import get_db
from app.models.models import CropRecommendation, User
from app.schemas.schemas import RecommendationIn
from app.services.recommendation import UNCERTAINTY_NOTE, score_crops

router = APIRouter(prefix="/recommendations", tags=["recommendations"])


def _serialize(record: CropRecommendation) -> dict:
    return {
        "id": record.id,
        "inputs": record.inputs,
        "results": record.results,
        "uncertainty_note": UNCERTAINTY_NOTE,
        "created_at": record.created_at.isoformat() if record.created_at else None,
    }


@router.post("", status_code=201)
def create_recommendation(payload: RecommendationIn, db: Session = Depends(get_db),
                          user: User = Depends(get_current_user)):
    inputs = payload.model_dump()
    results = score_crops(inputs)
    record = CropRecommendation(user_id=user.id, inputs=inputs, results=results)
    db.add(record)
    db.flush()
    audit(db, user.id, "create", "crop_recommendation", record.id)
    db.commit()
    db.refresh(record)
    return _serialize(record)


@router.get("")
def list_recommendations(db: Session = Depends(get_db),
                         user: User = Depends(get_current_user)):
    records = db.scalars(
        select(CropRecommendation)
        .where(CropRecommendation.user_id == user.id)
        .order_by(CropRecommendation.id.desc())
    ).all()
    return [_serialize(record) for record in records]


@router.get("/{recommendation_id}")
def get_recommendation(recommendation_id: int, db: Session = Depends(get_db),
                       user: User = Depends(get_current_user)):
    record = get_owned_or_404(
        db, CropRecommendation, recommendation_id, user, "Recommendation"
    )
    return _serialize(record)
