from pydantic import BaseModel, Field


class OperationalSettingsIn(BaseModel):
    currency_symbol: str = Field(default="R$", min_length=1, max_length=8)
    energy_cost_kwh: float = Field(default=0.75, ge=0)
    labor_cost_hour: float = Field(default=10, ge=0)
    failure_rate_pct: float = Field(default=10, ge=0, le=100)
    marketplace_rate_pct: float = Field(default=20, ge=0, le=99)
    tax_rate_pct: float = Field(default=5.5, ge=0, le=99)
    marketplace_fixed_fee: float = Field(default=4, ge=0)
    markup_pct: float = Field(default=200, ge=0, le=10000)
    printer_power_watts: float = Field(default=0, ge=0, le=100000)
    printer_cost_hour: float = Field(default=0, ge=0)
