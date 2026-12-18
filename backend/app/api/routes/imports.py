from dataclasses import asdict

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import get_db
from app.services.etl.shopee_etl import ETLValidationError, run_import

router = APIRouter(prefix="/api/imports", tags=["imports"])


@router.post("/shopee", status_code=201)
async def import_shopee(file: UploadFile = File(...), db: Session = Depends(get_db)):
    """Recebe o CSV da Shopee → ETL (Pandas) → pedidos, lucro líquido e baixa de estoque."""
    if not (file.filename or "").lower().endswith(".csv"):
        raise HTTPException(415, "Envie um arquivo .csv")
    raw = await file.read()
    if len(raw) > settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(413, f"Arquivo acima de {settings.max_upload_mb} MB")
    try:
        return asdict(run_import(db, file.filename, raw))
    except ETLValidationError as exc:
        raise HTTPException(422, str(exc)) from exc
