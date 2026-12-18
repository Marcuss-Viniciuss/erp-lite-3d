from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models import Filament, FilamentSpecification, StockMovement
from app.schemas import FilamentIn, FilamentOut, MovementIn

router = APIRouter(prefix="/api/filaments", tags=["filaments"])


def output(filament: Filament):
    spec = filament.specification
    return {
        "id": filament.id, "material": filament.material, "color": filament.color,
        "brand": filament.brand, "cost_per_kg": float(filament.cost_per_kg),
        "stock_g": filament.stock_g, "min_stock_g": filament.min_stock_g,
        "diameter_mm": spec.diameter_mm if spec else None,
        "spool_price": float(spec.spool_price) if spec and spec.spool_price is not None else None,
        "spool_size_kg": spec.spool_size_kg if spec else None,
        "density_g_cm3": spec.density_g_cm3 if spec else None,
        "nozzle_temp_c": spec.nozzle_temp_c if spec else None,
        "bed_temp_c": spec.bed_temp_c if spec else None,
        "length_per_roll_m": spec.length_per_roll_m if spec else None,
    }


@router.get("", response_model=list[FilamentOut])
def list_filaments(db: Session = Depends(get_db)):
    return [output(f) for f in db.scalars(select(Filament).order_by(Filament.material, Filament.color)).all()]


@router.post("", response_model=FilamentOut, status_code=201)
def create_filament(body: FilamentIn, db: Session = Depends(get_db)):
    values = body.model_dump()
    specification = {key: values.pop(key) for key in (
        "diameter_mm", "spool_price", "spool_size_kg", "density_g_cm3",
        "nozzle_temp_c", "bed_temp_c", "length_per_roll_m",
    )}
    if specification["spool_price"] is not None and specification["spool_size_kg"]:
        values["cost_per_kg"] = specification["spool_price"] / specification["spool_size_kg"]
    filament = Filament(**values)
    db.add(filament)
    db.flush()
    if any(value is not None for value in specification.values()):
        db.add(FilamentSpecification(filament_id=filament.id, **specification))
    if body.stock_g:
        db.add(StockMovement(filament_id=filament.id, delta_g=body.stock_g, reason="RESTOCK"))
    db.commit()
    db.refresh(filament)
    return output(filament)


@router.post("/{filament_id}/movements", response_model=FilamentOut, status_code=201)
def register_movement(filament_id: int, body: MovementIn, db: Session = Depends(get_db)):
    """Entrada de rolo (RESTOCK), peça falhada (FAILED_PRINT) ou ajuste de inventário."""
    filament = db.get(Filament, filament_id)
    if filament is None:
        raise HTTPException(404, "Filamento não encontrado")
    if body.reason == "RESTOCK" and body.delta_g <= 0:
        raise HTTPException(422, "RESTOCK exige quantidade positiva")
    if body.reason == "FAILED_PRINT" and body.delta_g >= 0:
        raise HTTPException(422, "FAILED_PRINT exige quantidade negativa")
    if body.delta_g == 0:
        raise HTTPException(422, "Quantidade não pode ser zero")

    db.add(StockMovement(filament_id=filament_id, delta_g=body.delta_g, reason=body.reason))
    db.execute(
        update(Filament).where(Filament.id == filament_id).values(stock_g=Filament.stock_g + body.delta_g)
    )
    db.commit()
    db.refresh(filament)
    db.refresh(filament)
    return output(filament)
