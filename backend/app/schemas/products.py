from pydantic import BaseModel, Field

class ProductMaterialIn(BaseModel):
    filament_id: int = Field(gt=0)
    grams: float = Field(gt=0, le=100000)

class ProductIn(BaseModel):
    sku: str = Field(min_length=2, max_length=60)
    name: str = Field(min_length=2, max_length=200)
    print_time_min: int = Field(default=0, ge=0, le=100000)
    extra_cost: float = Field(default=0, ge=0, le=1000000)
    supplies_cost: float = Field(default=0, ge=0, le=1000000)
    packaging_cost: float = Field(default=0, ge=0, le=1000000)
    materials: list[ProductMaterialIn] = Field(default_factory=list, max_length=30)
