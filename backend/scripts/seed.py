"""Popula filamentos, produtos e BOM de exemplo (idempotente).

Uso:  python -m scripts.seed
"""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

import app.models  # noqa: F401  (registra as tabelas no metadata)
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models import Filament, Product, ProductFilament

# material, cor, marca, R$/kg, estoque (g), mínimo (g)
FILAMENTS = [
    ("PLA", "Preto", None, 89.90, 2000, 300),
    ("PLA", "Branco", None, 92.00, 2200, 300),
    ("PETG", "Preto", None, 119.90, 1900, 300),
    ("PETG", "Azul", None, 124.90, 400, 250),
]

# sku, nome, custo extra (R$), tempo de impressão (min), BOM {(material, cor): gramas}
PRODUCTS = [
    ("VASO-ESP", "Vaso Espiral Decorativo", 1.50, 180, {("PLA", "Branco"): 120}),
    ("SUP-CEL", "Suporte de Celular Articulado", 1.00, 75, {("PLA", "Preto"): 45}),
    ("CHAV-3D", "Chaveiro Personalizado", 0.50, 20, {("PLA", "Preto"): 8}),
    ("ORG-DESK", "Organizador de Mesa Modular", 2.00, 360, {("PETG", "Preto"): 210}),
    ("LUM-LITO", "Luminária Litofania", 6.00, 420, {("PLA", "Branco"): 95, ("PLA", "Preto"): 20}),
    ("GANCHO-PETG", "Gancho Multiuso (kit 4)", 1.00, 90, {("PETG", "Azul"): 60}),
]


def seed(db: Session) -> bool:
    if db.scalar(select(func.count(Filament.id))):
        return False
    by_key: dict[tuple[str, str], Filament] = {}
    for material, color, brand, cost, stock, minimum in FILAMENTS:
        f = Filament(material=material, color=color, brand=brand, cost_per_kg=cost,
                     stock_g=stock, min_stock_g=minimum)
        db.add(f)
        by_key[(material, color)] = f
    db.flush()

    for sku, name, extra, minutes, bom in PRODUCTS:
        p = Product(sku=sku, name=name, extra_cost=extra, print_time_min=minutes)
        p.materials = [ProductFilament(filament_id=by_key[k].id, grams=g) for k, g in bom.items()]
        db.add(p)
    db.commit()
    return True


if __name__ == "__main__":
    Base.metadata.create_all(engine)
    with SessionLocal() as session:
        print("Seed aplicado." if seed(session) else "Banco já possui dados — nada a fazer.")
