"""LOAD + orquestração do ETL: grava pedidos, itens, ledger e baixa o estoque (tudo em 1 transação)."""
from __future__ import annotations

import hashlib
from collections import defaultdict
from dataclasses import dataclass

import pandas as pd
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.filament import Filament, StockMovement
from app.models.imports import ImportBatch
from app.models.order import Order, OrderItem
from app.models.product import Product, ProductFilament
from app.services.etl.shopee_transform import (
    ETLValidationError,
    TransformResult,
    extract,
    transform,
)
from app.services.operational_settings import get_operational_settings

_CHUNK = 500


@dataclass
class ImportSummary:
    batch_id: int
    rows: int
    orders_created: int
    orders_updated: int
    unmapped_skus: list[str]
    stock_delta_g: dict[str, float]  # negativo = consumido, positivo = devolvido (cancelamento)


def _clean(value):
    """NaN/None/'' → None (para gravar NULL no banco)."""
    if value is None or (isinstance(value, float) and pd.isna(value)):
        return None
    text = str(value).strip()
    return text or None


def load_bom(db: Session) -> pd.DataFrame:
    settings = get_operational_settings(db)
    rows = db.execute(
        select(
            Product.id, Product.sku, Product.extra_cost, Product.print_time_min,
            ProductFilament.filament_id, ProductFilament.grams, Filament.cost_per_kg,
        )
        .join(ProductFilament, ProductFilament.product_id == Product.id)
        .join(Filament, Filament.id == ProductFilament.filament_id)
    ).all()
    bom = pd.DataFrame(
        rows, columns=["product_id", "sku", "extra_cost", "print_time_min", "filament_id", "grams", "cost_per_kg"]
    )
    for col in ("extra_cost", "print_time_min", "cost_per_kg", "grams"):
        bom[col] = bom[col].astype(float)
    if not bom.empty:
        bom["material_cost"] = bom["grams"] * bom["cost_per_kg"] / 1000
        time_hours = bom["print_time_min"] / 60
        hourly_machine = settings.printer_cost_hour + settings.printer_power_watts / 1000 * settings.energy_cost_kwh
        overhead = time_hours * (settings.labor_cost_hour + hourly_machine)
        material_by_product = bom.groupby("product_id")["material_cost"].sum()
        base_by_product = material_by_product + bom.groupby("product_id")["extra_cost"].first() + overhead.groupby(bom["product_id"]).first()
        reserve_by_product = base_by_product * settings.failure_rate_pct / 100
        bom["extra_cost"] += overhead + bom["product_id"].map(reserve_by_product)
        bom.drop(columns=["print_time_min", "material_cost"], inplace=True)
    return bom


def _existing_orders(db: Session, order_sns: list[str]) -> dict[str, Order]:
    found: dict[str, Order] = {}
    for i in range(0, len(order_sns), _CHUNK):
        chunk = order_sns[i : i + _CHUNK]
        for order in db.scalars(select(Order).where(Order.order_sn.in_(chunk))):
            found[order.order_sn] = order
    return found


def _reverse_stock(db: Session, order: Order, delta: dict[int, float]) -> None:
    """Pedido cancelado depois de importado → devolve ao estoque o que foi baixado."""
    moves = db.scalars(
        select(StockMovement)
        .join(OrderItem, StockMovement.order_item_id == OrderItem.id)
        .where(OrderItem.order_id == order.id, StockMovement.reason == "ORDER")
    ).all()
    for m in moves:
        db.add(StockMovement(
            filament_id=m.filament_id, order_item_id=m.order_item_id,
            delta_g=-m.delta_g, reason="CANCEL_REVERSAL",
        ))
        delta[m.filament_id] += -m.delta_g


def load(
    db: Session, filename: str, raw: bytes, result: TransformResult, bom: pd.DataFrame
) -> ImportSummary:
    records = result.orders.to_dict("records")
    existing = _existing_orders(db, [r["order_sn"] for r in records])
    products = {sku: pid for pid, sku in db.execute(select(Product.id, Product.sku))}
    lines_by_order = {sn: g for sn, g in result.items.groupby("order_sn")}
    bom_by_sku = {sku: g for sku, g in bom.groupby("sku")} if not bom.empty else {}

    batch = ImportBatch(
        filename=filename, file_hash=hashlib.sha256(raw).hexdigest(),
        rows=len(result.items), unmapped_skus=result.unmapped_skus,
    )
    db.add(batch)
    db.flush()

    created = updated = 0
    delta: dict[int, float] = defaultdict(float)  # filament_id → variação líquida em gramas

    for rec in records:
        fields = dict(
            created_at=rec["created_at"].to_pydatetime(),
            marketplace_status=rec["marketplace_status"],
            gross_revenue=rec["gross_revenue"], seller_discount=rec["seller_discount"],
            marketplace_fees=rec["marketplace_fees"],
            shipping_cost_seller=rec["shipping_cost_seller"],
            net_received=rec["net_received"], cogs=rec["cogs"], net_profit=rec["net_profit"],
            cost_complete=bool(rec["cost_complete"]),
            buyer_name=_clean(rec["buyer_name"]), ship_address=_clean(rec["ship_address"]),
            carrier=_clean(rec["carrier"]), tracking_no=_clean(rec["tracking_no"]),
            batch_id=batch.id,
        )

        order = existing.get(rec["order_sn"])
        if order is not None:
            # Reimportação: atualiza o financeiro, NUNCA baixa estoque de novo.
            for key, value in fields.items():
                setattr(order, key, value)
            if rec["is_cancelled"] and order.fulfillment_status != "cancelled":
                _reverse_stock(db, order, delta)
                order.fulfillment_status = "cancelled"
            updated += 1
            continue

        order = Order(order_sn=rec["order_sn"], fulfillment_status=rec["fulfillment_status"], **fields)
        db.add(order)
        created += 1

        for line in lines_by_order[rec["order_sn"]].itertuples():
            item = OrderItem(
                order=order, product_id=products.get(line.sku), sku=line.sku,
                name=line.name, qty=int(line.qty), unit_price=float(line.unit_price),
            )
            db.add(item)
            if rec["is_cancelled"] or line.sku not in bom_by_sku:
                continue
            db.flush()  # precisa do item.id para o ledger
            for b in bom_by_sku[line.sku].itertuples():
                grams = float(b.grams) * int(line.qty)
                delta[int(b.filament_id)] -= grams
                db.add(StockMovement(
                    filament_id=int(b.filament_id), order_item_id=item.id,
                    delta_g=-grams, reason="ORDER",
                ))

    # Atualização atômica no banco: UPDATE ... SET stock_g = stock_g + :delta
    for filament_id, change in delta.items():
        if change:
            db.execute(
                update(Filament).where(Filament.id == filament_id)
                .values(stock_g=Filament.stock_g + change)
            )

    batch.orders_created, batch.orders_updated = created, updated
    db.commit()

    labels = {f.id: f.label for f in db.scalars(select(Filament))}
    return ImportSummary(
        batch_id=batch.id, rows=len(result.items), orders_created=created,
        orders_updated=updated, unmapped_skus=result.unmapped_skus,
        stock_delta_g={labels[k]: round(v, 1) for k, v in delta.items() if v},
    )


def run_import(db: Session, filename: str, raw: bytes) -> ImportSummary:
    file_hash = hashlib.sha256(raw).hexdigest()
    if db.scalar(select(ImportBatch.id).where(ImportBatch.file_hash == file_hash)):
        raise ETLValidationError("Este arquivo já foi importado.")
    bom = load_bom(db)
    result = transform(extract(raw), bom)
    return load(db, filename, raw, result, bom)


__all__ = ["ETLValidationError", "ImportSummary", "run_import"]
