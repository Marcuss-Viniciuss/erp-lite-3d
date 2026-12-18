from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_sn: Mapped[str] = mapped_column(String(40), unique=True, index=True)  # ID do pedido na Shopee
    created_at: Mapped[datetime] = mapped_column(DateTime, index=True)
    marketplace_status: Mapped[str] = mapped_column(String(40))
    # pending | shipped | cancelled
    fulfillment_status: Mapped[str] = mapped_column(String(20), default="pending", index=True)

    # financeiro (calculado pelo ETL)
    gross_revenue: Mapped[float] = mapped_column(Numeric(12, 2))
    seller_discount: Mapped[float] = mapped_column(Numeric(12, 2), default=0)
    marketplace_fees: Mapped[float] = mapped_column(Numeric(12, 2), default=0)  # comissão + serviço + transação
    shipping_cost_seller: Mapped[float] = mapped_column(Numeric(12, 2), default=0)
    net_received: Mapped[float] = mapped_column(Numeric(12, 2))
    cogs: Mapped[float] = mapped_column(Numeric(12, 2), default=0)  # filamento + custos extras
    net_profit: Mapped[float] = mapped_column(Numeric(12, 2))
    cost_complete: Mapped[bool] = mapped_column(Boolean, default=True)  # False = há SKU sem BOM

    # logística
    buyer_name: Mapped[str | None] = mapped_column(String(120))
    ship_address: Mapped[str | None] = mapped_column(String(400))
    carrier: Mapped[str | None] = mapped_column(String(60))
    tracking_no: Mapped[str | None] = mapped_column(String(60))

    batch_id: Mapped[int | None] = mapped_column(ForeignKey("import_batches.id"))
    items: Mapped[list["OrderItem"]] = relationship(back_populates="order", cascade="all, delete-orphan")


class OrderItem(Base):
    __tablename__ = "order_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), index=True)
    product_id: Mapped[int | None] = mapped_column(ForeignKey("products.id"))
    sku: Mapped[str] = mapped_column(String(60))
    name: Mapped[str] = mapped_column(String(200))
    qty: Mapped[int]
    unit_price: Mapped[float] = mapped_column(Numeric(12, 2))

    order: Mapped[Order] = relationship(back_populates="items")
