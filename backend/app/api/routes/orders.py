from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.db.session import get_db
from app.models import Order
from app.schemas import OrderOut

router = APIRouter(prefix="/api/orders", tags=["orders"])


@router.get("", response_model=list[OrderOut])
def list_orders(
    status: Literal["pending", "shipped", "cancelled"] | None = None,
    limit: int = Query(200, ge=1, le=1000),
    db: Session = Depends(get_db),
):
    query = select(Order).options(selectinload(Order.items)).order_by(Order.created_at.desc()).limit(limit)
    if status:
        query = query.where(Order.fulfillment_status == status)
    return db.scalars(query).all()


@router.patch("/{order_id}/ship", response_model=OrderOut)
def mark_shipped(order_id: int, db: Session = Depends(get_db)):
    order = db.get(Order, order_id, options=[selectinload(Order.items)])
    if order is None:
        raise HTTPException(404, "Pedido não encontrado")
    if order.fulfillment_status == "cancelled":
        raise HTTPException(409, "Pedido cancelado não pode ser enviado")
    order.fulfillment_status = "shipped"
    db.commit()
    return order
