"""Testes do ETL (Pandas puro, sem banco)."""
import pandas as pd
import pytest

from app.services.etl.shopee_transform import ETLValidationError, extract, parse_money, transform

BOM = pd.DataFrame({
    "sku": ["VASO-P", "SUP-CEL"], "extra_cost": [1.0, 1.0], "filament_id": [1, 1],
    "grams": [100.0, 40.0], "cost_per_kg": [100.0, 100.0], "product_id": [1, 2],
})


def _df(**overrides):
    base = {
        "order_sn": ["A1", "A1"], "created_at": ["10/11/2026 10:00"] * 2,
        "marketplace_status": ["Concluído"] * 2, "sku": ["VASO-P", "SUP-CEL"],
        "name": ["Vaso", "Suporte"], "qty": ["1", "2"],
        "unit_price": ["R$ 50,00", "R$ 25,00"], "seller_discount": ["R$ 0,00"] * 2,
        "commission_fee": ["R$ 20,00"] * 2, "service_fee": ["R$ 5,00"] * 2,
        "transaction_fee": ["R$ 2,00"] * 2, "shipping_cost_seller": ["0"] * 2,
        "amount_released": ["0"] * 2, "buyer_name": [None] * 2, "ship_address": [None] * 2,
        "carrier": [None] * 2, "tracking_no": [None] * 2,
    }
    base.update(overrides)
    return pd.DataFrame(base)


def test_parse_money_handles_brl_and_plain_formats():
    s = pd.Series(["R$ 1.234,56", "12,5", "1234.56", None, "R$ 0,00"])
    assert parse_money(s).tolist() == [1234.56, 12.5, 1234.56, 0.0, 0.0]


def test_fees_not_double_counted_for_multi_item_orders():
    o = transform(_df(), BOM).orders.iloc[0]
    assert o["gross_revenue"] == 100.0
    assert o["marketplace_fees"] == 27.0  # e não 54.0
    assert o["net_received"] == 73.0
    assert o["cogs"] == 10 + 1 + 2 * (4 + 1)  # 21.0
    assert o["net_profit"] == 52.0
    assert bool(o["cost_complete"]) is True


def test_amount_released_is_source_of_truth_when_present():
    o = transform(_df(amount_released=["R$ 70,00"] * 2), BOM).orders.iloc[0]
    assert o["net_received"] == 70.0
    assert o["net_profit"] == 49.0


def test_unmapped_sku_is_reported_and_flags_order():
    result = transform(_df(sku=["VASO-P", "DESCONHECIDO"]), BOM)
    assert result.unmapped_skus == ["DESCONHECIDO"]
    assert bool(result.orders.iloc[0]["cost_complete"]) is False


def test_cancelled_and_shipped_status_mapping():
    result = transform(_df(marketplace_status=["Cancelado"] * 2), BOM)
    assert result.orders.iloc[0]["fulfillment_status"] == "cancelled"
    result = transform(_df(marketplace_status=["Pronto para envio"] * 2), BOM)
    assert result.orders.iloc[0]["fulfillment_status"] == "pending"


def test_extract_rejects_csv_without_required_columns():
    with pytest.raises(ETLValidationError):
        extract(b"foo;bar\n1;2\n")


def test_extract_and_transform_on_sample_file():
    from pathlib import Path

    raw = (Path(__file__).parents[2] / "samples" / "shopee_sample.csv").read_bytes()
    result = transform(extract(raw), BOM.iloc[0:0])
    assert len(result.orders) == 45
    assert result.orders["net_profit"].notna().all()
