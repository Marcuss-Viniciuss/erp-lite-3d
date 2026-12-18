from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.settings import OperationalSettingsIn
from app.services.operational_settings import get_operational_settings

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get("")
def read_settings(db: Session = Depends(get_db)):
    settings = get_operational_settings(db)
    return {column.name: getattr(settings, column.name) for column in settings.__table__.columns}


@router.put("")
def update_settings(body: OperationalSettingsIn, db: Session = Depends(get_db)):
    if body.marketplace_rate_pct + body.tax_rate_pct >= 100:
        raise HTTPException(422, "A soma de marketplace e impostos precisa ser menor que 100%.")
    settings = get_operational_settings(db)
    for key, value in body.model_dump().items():
        setattr(settings, key, value)
    db.commit()
    db.refresh(settings)
    return {column.name: getattr(settings, column.name) for column in settings.__table__.columns}
