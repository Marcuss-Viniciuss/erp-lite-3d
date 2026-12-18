from sqlalchemy import Float, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class OperationalSettings(Base):
    __tablename__ = "operational_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    currency_symbol: Mapped[str] = mapped_column(String(8), default="R$")
    energy_cost_kwh: Mapped[float] = mapped_column(Float, default=0.75)
    labor_cost_hour: Mapped[float] = mapped_column(Float, default=10)
    failure_rate_pct: Mapped[float] = mapped_column(Float, default=10)
    marketplace_rate_pct: Mapped[float] = mapped_column(Float, default=20)
    tax_rate_pct: Mapped[float] = mapped_column(Float, default=5.5)
    marketplace_fixed_fee: Mapped[float] = mapped_column(Float, default=4)
    markup_pct: Mapped[float] = mapped_column(Float, default=200)
    printer_power_watts: Mapped[float] = mapped_column(Float, default=0)
    printer_cost_hour: Mapped[float] = mapped_column(Float, default=0)
