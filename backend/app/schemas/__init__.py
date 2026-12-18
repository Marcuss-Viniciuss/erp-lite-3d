from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class OrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    sku: str
    name: str
    qty: int
    unit_price: float


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order_sn: str
    created_at: datetime
    marketplace_status: str
    fulfillment_status: str
    gross_revenue: float
    marketplace_fees: float
    net_received: float
    cogs: float
    net_profit: float
    cost_complete: bool
    buyer_name: str | None
    ship_address: str | None
    carrier: str | None
    tracking_no: str | None
    items: list[OrderItemOut]


class FilamentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    material: str
    color: str
    brand: str | None
    cost_per_kg: float
    stock_g: float
    min_stock_g: float
    diameter_mm: float | None = None
    spool_price: float | None = None
    spool_size_kg: float | None = None
    density_g_cm3: float | None = None
    nozzle_temp_c: int | None = None
    bed_temp_c: int | None = None
    length_per_roll_m: float | None = None


class FilamentIn(BaseModel):
    material: str = Field(min_length=2, max_length=20)
    color: str = Field(min_length=2, max_length=40)
    brand: str | None = None
    cost_per_kg: float = Field(gt=0)
    stock_g: float = Field(default=0, ge=0)
    min_stock_g: float = Field(default=250, ge=0)
    diameter_mm: float | None = Field(default=None, gt=0)
    spool_price: float | None = Field(default=None, gt=0)
    spool_size_kg: float | None = Field(default=None, gt=0)
    density_g_cm3: float | None = Field(default=None, gt=0)
    nozzle_temp_c: int | None = Field(default=None, ge=0, le=500)
    bed_temp_c: int | None = Field(default=None, ge=0, le=250)
    length_per_roll_m: float | None = Field(default=None, gt=0)


class MovementIn(BaseModel):
    delta_g: float
    reason: Literal["RESTOCK", "FAILED_PRINT", "ADJUSTMENT"]
