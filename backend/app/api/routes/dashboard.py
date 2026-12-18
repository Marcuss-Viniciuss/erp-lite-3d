from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models import Filament, Order

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])
VALID = Order.fulfillment_status != "cancelled"


@router.get("/summary")
def summary(db: Session = Depends(get_db)):
    gross, profit, fees = db.execute(
        select(
            func.coalesce(func.sum(Order.gross_revenue), 0),
            func.coalesce(func.sum(Order.net_profit), 0),
            func.coalesce(func.sum(Order.marketplace_fees), 0),
        ).where(VALID)
    ).one()
    pending = db.scalar(select(func.count(Order.id)).where(Order.fulfillment_status == "pending"))
    low = db.scalars(
        select(Filament).where(Filament.stock_g <= Filament.min_stock_g).order_by(Filament.stock_g)
    ).all()
    gross, profit, fees = float(gross), float(profit), float(fees)
    return {
        "gross": gross,
        "profit": profit,
        "fees": fees,
        "margin_pct": round(profit / gross * 100, 1) if gross else 0,
        "pending_orders": pending or 0,
        "low_stock": [
            {"id": f.id, "label": f.label, "stock_g": f.stock_g, "min_g": f.min_stock_g} for f in low
        ],
    }


@router.get("/revenue")
def revenue(days: int = Query(30, ge=1, le=365), db: Session = Depends(get_db)):
    since = datetime.now() - timedelta(days=days)
    day = func.date(Order.created_at)  # portátil: SQLite e PostgreSQL
    rows = db.execute(
        select(day, func.sum(Order.gross_revenue), func.sum(Order.net_profit))
        .where(Order.created_at >= since, VALID)
        .group_by(day)
        .order_by(day)
    ).all()
    return [{"date": str(d), "gross": float(g), "profit": float(p)} for d, g, p in rows]
