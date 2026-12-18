from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Numeric, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Filament(Base):
    __tablename__ = "filaments"

    id: Mapped[int] = mapped_column(primary_key=True)
    material: Mapped[str] = mapped_column(String(20), index=True)  # PLA, PETG...
    color: Mapped[str] = mapped_column(String(40))
    brand: Mapped[str | None] = mapped_column(String(60))
    cost_per_kg: Mapped[float] = mapped_column(Numeric(10, 2))  # R$/kg
    stock_g: Mapped[float] = mapped_column(Float, default=0)  # saldo atual em gramas
    min_stock_g: Mapped[float] = mapped_column(Float, default=250)  # gatilho do alerta

    movements: Mapped[list["StockMovement"]] = relationship(back_populates="filament")
    specification: Mapped["FilamentSpecification | None"] = relationship(
        back_populates="filament", cascade="all, delete-orphan", uselist=False
    )

    @property
    def label(self) -> str:
        return f"{self.material} {self.color}"


class FilamentSpecification(Base):
    __tablename__ = "filament_specifications"

    filament_id: Mapped[int] = mapped_column(ForeignKey("filaments.id"), primary_key=True)
    diameter_mm: Mapped[float | None] = mapped_column(Float)
    spool_price: Mapped[float | None] = mapped_column(Numeric(10, 2))
    spool_size_kg: Mapped[float | None] = mapped_column(Float)
    density_g_cm3: Mapped[float | None] = mapped_column(Float)
    nozzle_temp_c: Mapped[int | None] = mapped_column()
    bed_temp_c: Mapped[int | None] = mapped_column()
    length_per_roll_m: Mapped[float | None] = mapped_column(Float)

    filament: Mapped[Filament] = relationship(back_populates="specification")


class StockMovement(Base):
    """Ledger: toda entrada/saída de filamento fica registrada e auditável."""

    __tablename__ = "stock_movements"

    id: Mapped[int] = mapped_column(primary_key=True)
    filament_id: Mapped[int] = mapped_column(ForeignKey("filaments.id"), index=True)
    order_item_id: Mapped[int | None] = mapped_column(ForeignKey("order_items.id"))
    delta_g: Mapped[float] = mapped_column(Float)  # negativo = consumo
    # ORDER | CANCEL_REVERSAL | RESTOCK | ADJUSTMENT | FAILED_PRINT
    reason: Mapped[str] = mapped_column(String(30))
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    filament: Mapped[Filament] = relationship(back_populates="movements")
