import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import audit, get_current_user
from app.database.session import get_db
from app.models.models import DiseaseScan, User
from app.schemas.schemas import DiseaseScanOut, MessageOut
from app.services.disease import get_disease_adapter

router = APIRouter(prefix="/disease-scans", tags=["disease-scans"])

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_SIZE_BYTES = 5 * 1024 * 1024


@router.post("", response_model=DiseaseScanOut, status_code=201)
async def create_scan(file: UploadFile = File(...),
                      crop_name: str | None = Form(default=None),
                      db: Session = Depends(get_db),
                      user: User = Depends(get_current_user)):
    extension = Path(file.filename or "").suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Only JPG, JPEG, PNG, or WEBP images are allowed.",
        )
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Invalid image content type. Upload a JPG, PNG, or WEBP image.",
        )
    content = await file.read()
    if len(content) > MAX_SIZE_BYTES:
        raise HTTPException(status_code=413, detail="Image is larger than 5 MB.")
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded image is empty.")

    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}{extension}"
    stored_path = settings.upload_dir / stored_name
    stored_path.write_bytes(content)

    analysis = get_disease_adapter().analyze(str(stored_path), crop_name)
    scan = DiseaseScan(
        user_id=user.id,
        image_path=stored_name,
        original_filename=file.filename,
        crop_name=crop_name,
        status=analysis["status"],
        possible_disease=analysis["possible_disease"],
        confidence=analysis["confidence"],
        guidance=analysis["guidance"],
    )
    db.add(scan)
    db.flush()
    audit(db, user.id, "create", "disease_scan", scan.id)
    db.commit()
    db.refresh(scan)
    return scan


@router.get("", response_model=list[DiseaseScanOut])
def list_scans(db: Session = Depends(get_db),
               user: User = Depends(get_current_user)):
    query = select(DiseaseScan).order_by(DiseaseScan.id.desc())
    # Experts and admins can review all scans read-only; farmers see their own.
    if user.role not in ("admin", "expert"):
        query = query.where(DiseaseScan.user_id == user.id)
    return db.scalars(query).all()


def _get_scan(db: Session, scan_id: int, user: User) -> DiseaseScan:
    scan = db.get(DiseaseScan, scan_id)
    if scan is None or (scan.user_id != user.id and user.role not in ("admin", "expert")):
        raise HTTPException(status_code=404, detail="Disease scan not found.")
    return scan


@router.get("/{scan_id}", response_model=DiseaseScanOut)
def get_scan(scan_id: int, db: Session = Depends(get_db),
             user: User = Depends(get_current_user)):
    return _get_scan(db, scan_id, user)


@router.delete("/{scan_id}", response_model=MessageOut)
def delete_scan(scan_id: int, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    scan = db.get(DiseaseScan, scan_id)
    if scan is None or scan.user_id != user.id:
        raise HTTPException(status_code=404, detail="Disease scan not found.")
    image_file = settings.upload_dir / Path(scan.image_path).name
    audit(db, user.id, "delete", "disease_scan", scan.id)
    db.delete(scan)
    db.commit()
    image_file.unlink(missing_ok=True)
    return MessageOut(message="Disease scan deleted successfully.")
