from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.db.session import get_db
from app.models import Filament, OperationalSettings, Product, ProductCostDetail, ProductFilament
from app.schemas.products import ProductIn
from app.services.operational_settings import get_operational_settings

router = APIRouter(prefix="/api/products", tags=["products"])


def output(product: Product, settings: OperationalSettings, details: ProductCostDetail | None = None):
    materials_cost = sum(
        float(item.grams) * float(item.filament.cost_per_kg) / 1000 for item in product.materials
    )
    hours = product.print_time_min / 60
    energy_cost = hours * settings.printer_power_watts / 1000 * settings.energy_cost_kwh
    printer_cost = hours * settings.printer_cost_hour
    labor_cost = hours * settings.labor_cost_hour
    supplies_cost = float(details.supplies_cost) if details else float(product.extra_cost or 0)
    packaging_cost = float(details.packaging_cost) if details else 0
    base_cost = materials_cost + energy_cost + printer_cost + labor_cost + supplies_cost + packaging_cost
    failure_cost = base_cost * settings.failure_rate_pct / 100
    final_cost = base_cost + failure_cost
    suggested_price = final_cost * (1 + settings.markup_pct / 100)
    fee_rate = (settings.marketplace_rate_pct + settings.tax_rate_pct) / 100
    marketplace_price = (
        (suggested_price + settings.marketplace_fixed_fee) / (1 - fee_rate)
        if fee_rate < 1 else 0
    )
    return {
        "id": product.id,
        "sku": product.sku,
        "name": product.name,
        "print_time_min": product.print_time_min,
        "extra_cost": float(product.extra_cost or 0),
        "supplies_cost": supplies_cost,
        "packaging_cost": packaging_cost,
        "costs": {
            "materials": round(materials_cost, 2), "energy": round(energy_cost, 2),
            "printer": round(printer_cost, 2), "labor": round(labor_cost, 2),
            "supplies": round(supplies_cost, 2), "packaging": round(packaging_cost, 2),
            "failure": round(failure_cost, 2), "total": round(final_cost, 2),
            "suggested_price": round(suggested_price, 2),
            "marketplace_price": round(marketplace_price, 2),
        },
        "materials": [
            {
                "id": item.id,
                "filament_id": item.filament_id,
                "grams": float(item.grams),
                "material": item.filament.material,
                "color": item.filament.color,
                "brand": item.filament.brand,
                "cost_per_kg": float(item.filament.cost_per_kg),
            }
            for item in product.materials
        ],
    }


def validate_materials(db: Session, materials):
    ids = [item.filament_id for item in materials]
    if len(ids) != len(set(ids)):
        raise HTTPException(422, "Cada filamento pode aparecer uma vez na ficha técnica.")
    found = set(db.scalars(select(Filament.id).where(Filament.id.in_(ids))).all()) if ids else set()
    if set(ids) - found:
        raise HTTPException(422, "Um ou mais filamentos não existem no estoque.")


@router.get("")
def list_products(db: Session = Depends(get_db)):
    settings = get_operational_settings(db)
    products = db.scalars(
        select(Product).options(
            selectinload(Product.materials).selectinload(ProductFilament.filament)
        ).order_by(Product.name)
    ).all()
    details = {item.product_id: item for item in db.scalars(select(ProductCostDetail)).all()}
    return [output(product, settings, details.get(product.id)) for product in products]


@router.post("", status_code=201)
def create_product(body: ProductIn, db: Session = Depends(get_db)):
    sku = body.sku.strip().upper()
    if db.scalar(select(Product.id).where(Product.sku == sku)):
        raise HTTPException(409, "Já existe um produto com esse SKU.")
    validate_materials(db, body.materials)
    product = Product(
        sku=sku,
        name=body.name.strip(),
        print_time_min=body.print_time_min,
        extra_cost=body.extra_cost + body.supplies_cost + body.packaging_cost,
        materials=[ProductFilament(filament_id=m.filament_id, grams=m.grams) for m in body.materials],
    )
    db.add(product)
    db.commit()
    db.add(ProductCostDetail(product_id=product.id, supplies_cost=body.supplies_cost, packaging_cost=body.packaging_cost))
    db.commit()
    settings = get_operational_settings(db)
    saved = db.scalar(
        select(Product).where(Product.id == product.id).options(
            selectinload(Product.materials).selectinload(ProductFilament.filament)
        )
    )
    return output(saved, settings, db.get(ProductCostDetail, product.id))


@router.put("/{product_id}")
def update_product(product_id: int, body: ProductIn, db: Session = Depends(get_db)):
    product = db.scalar(
        select(Product).where(Product.id == product_id).options(
            selectinload(Product.materials).selectinload(ProductFilament.filament)
        )
    )
    if product is None:
        raise HTTPException(404, "Produto não encontrado.")
    sku = body.sku.strip().upper()
    duplicate = db.scalar(select(Product.id).where(Product.sku == sku, Product.id != product_id))
    if duplicate:
        raise HTTPException(409, "Já existe outro produto com esse SKU.")
    validate_materials(db, body.materials)
    product.sku = sku
    product.name = body.name.strip()
    product.print_time_min = body.print_time_min
    product.extra_cost = body.extra_cost + body.supplies_cost + body.packaging_cost
    product.materials = [
        ProductFilament(filament_id=m.filament_id, grams=m.grams) for m in body.materials
    ]
    detail = db.get(ProductCostDetail, product.id)
    if detail is None:
        detail = ProductCostDetail(product_id=product.id)
        db.add(detail)
    detail.supplies_cost = body.supplies_cost
    detail.packaging_cost = body.packaging_cost
    db.commit()
    db.refresh(product)
    settings = get_operational_settings(db)
    return output(product, settings, db.get(ProductCostDetail, product.id))
