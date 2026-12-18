from sqlalchemy import Float, ForeignKey, Numeric, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Product(Base):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(primary_key=True)
    sku: Mapped[str] = mapped_column(String(60), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200))
    print_time_min: Mapped[int] = mapped_column(default=0)
    extra_cost: Mapped[float] = mapped_column(Numeric(10, 2), default=0)  # embalagem, ímãs, LED, energia

    materials: Mapped[list["ProductFilament"]] = relationship(
        back_populates="product", cascade="all, delete-orphan"
    )


class ProductFilament(Base):
    """BOM: quantas gramas de cada filamento 1 unidade do produto consome."""

    __tablename__ = "product_filaments"
    __table_args__ = (UniqueConstraint("product_id", "filament_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"))
    filament_id: Mapped[int] = mapped_column(ForeignKey("filaments.id"))
    grams: Mapped[float] = mapped_column(Float)  # inclui purga/suporte médios

    product: Mapped[Product] = relationship(back_populates="materials")
    filament: Mapped["Filament"] = relationship()


class ProductCostDetail(Base):
    __tablename__ = "product_cost_details"

    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), primary_key=True)
    supplies_cost: Mapped[float] = mapped_column(Numeric(10, 2), default=0)
    packaging_cost: Mapped[float] = mapped_column(Numeric(10, 2), default=0)

