"""Extract + Transform do CSV da Shopee. Módulo 100% Pandas (sem banco) → fácil de testar.

Regras de negócio:
  * taxas reais      = comissão + serviço + transação
  * líquido recebido = valor liberado (se existir) senão bruto − desconto − taxas − frete do vendedor
  * CPV (COGS)       = Σ (Σ gramas×custo/g do BOM + custo extra) × qtd
  * lucro líquido    = líquido recebido − CPV
  * O CSV tem UMA LINHA POR ITEM, mas taxas/descontos são POR PEDIDO e se repetem em cada linha.
    Por isso agregamos com "first" (nunca "sum") para não inflar as taxas.
"""
from __future__ import annotations

import io
from dataclasses import dataclass, field

import pandas as pd

# ── Mapeamento: coluna do CSV da Shopee → nome interno ────────────────────────
# AJUSTE com o cabeçalho do seu export real (os nomes mudam entre relatórios).
COLUMN_MAP = {
    "ID do pedido": "order_sn",
    "Data de criação do pedido": "created_at",
    "Status do pedido": "marketplace_status",
    "Número de referência SKU": "sku",
    "Nome do Produto": "name",
    "Quantidade": "qty",
    "Preço original": "unit_price",
    "Desconto do vendedor": "seller_discount",
    "Taxa de comissão": "commission_fee",
    "Taxa de serviço": "service_fee",
    "Taxa de transação": "transaction_fee",
    "Frete pago pelo vendedor": "shipping_cost_seller",
    "Valor liberado": "amount_released",
    # opcionais (logística)
    "Nome do destinatário": "buyer_name",
    "Endereço de entrega": "ship_address",
    "Transportadora": "carrier",
    "Código de rastreio": "tracking_no",
}
REQUIRED = ["order_sn", "created_at", "marketplace_status", "sku", "qty", "unit_price"]
MONEY_COLS = [
    "unit_price", "seller_discount", "commission_fee", "service_fee",
    "transaction_fee", "shipping_cost_seller", "amount_released",
]
OPTIONAL_TEXT = ["buyer_name", "ship_address", "carrier", "tracking_no", "name"]

CANCELLED = {"cancelado", "cancelled", "canceled"}
SHIPPED = {"enviado", "concluído", "concluido", "em trânsito", "em transito", "completed", "shipped"}

MONEY_FIELDS = [
    "gross_revenue", "seller_discount", "marketplace_fees",
    "shipping_cost_seller", "net_received", "cogs", "net_profit",
]


class ETLValidationError(ValueError):
    pass


@dataclass
class TransformResult:
    orders: pd.DataFrame
    items: pd.DataFrame
    unmapped_skus: list[str] = field(default_factory=list)


# ── EXTRACT ───────────────────────────────────────────────────────────────────
def extract(raw: bytes) -> pd.DataFrame:
    try:
        df = pd.read_csv(
            io.BytesIO(raw), sep=None, engine="python", encoding="utf-8-sig", dtype=str
        )  # sep=None detecta ';' ou ','
    except Exception as exc:  # arquivo vazio, binário, etc.
        raise ETLValidationError(f"Não foi possível ler o CSV: {exc}") from exc

    df.columns = df.columns.str.strip()
    df = df.rename(columns=COLUMN_MAP)

    missing = [c for c in REQUIRED if c not in df.columns]
    if missing:
        raise ETLValidationError(f"Colunas obrigatórias ausentes: {missing}")

    for col in MONEY_COLS:
        if col not in df.columns:
            df[col] = "0"
    for col in OPTIONAL_TEXT:
        if col not in df.columns:
            df[col] = None
    return df.dropna(subset=["order_sn"]).reset_index(drop=True)


# ── TRANSFORM ─────────────────────────────────────────────────────────────────
def parse_money(s: pd.Series) -> pd.Series:
    """'R$ 1.234,56' → 1234.56 (também aceita '1234.56')."""
    s = s.fillna("0").astype(str).str.replace(r"[^\d,.\-]", "", regex=True)
    br = s.str.contains(",", regex=False)
    converted = s.str.replace(".", "", regex=False).str.replace(",", ".", regex=False)
    s = s.where(~br, converted)
    return pd.to_numeric(s, errors="coerce").fillna(0.0)


def _unit_cost_by_sku(bom: pd.DataFrame) -> pd.Series:
    """Custo unitário por SKU = Σ(gramas × custo/g) + custo extra."""
    if bom.empty:
        return pd.Series(dtype=float)
    bom = bom.assign(material_cost=bom["grams"].astype(float) * bom["cost_per_kg"].astype(float) / 1000)
    per_sku = bom.groupby("sku").agg(material=("material_cost", "sum"), extra=("extra_cost", "first"))
    return per_sku["material"] + per_sku["extra"].astype(float)


def transform(df: pd.DataFrame, bom: pd.DataFrame) -> TransformResult:
    """bom: colunas [sku, extra_cost, filament_id, grams, cost_per_kg] (1 linha por sku×filamento)."""
    df = df.copy()
    for col in MONEY_COLS:
        df[col] = parse_money(df[col])
    df["qty"] = pd.to_numeric(df["qty"], errors="coerce").fillna(1).astype(int).clip(lower=1)
    df["created_at"] = pd.to_datetime(df["created_at"], format="mixed", dayfirst=True, errors="coerce")
    df["sku"] = df["sku"].fillna("SEM-SKU").astype(str).str.strip()
    df["marketplace_status"] = df["marketplace_status"].fillna("").astype(str).str.strip()
    df["name"] = df["name"].fillna(df["sku"])

    bad = df["created_at"].isna()
    if bad.any():
        raise ETLValidationError(f"{int(bad.sum())} linha(s) com data inválida")

    df["line_gross"] = df["unit_price"] * df["qty"]

    unit_cost = _unit_cost_by_sku(bom)
    df["unit_cost"] = df["sku"].map(unit_cost)
    unmapped = sorted(df.loc[df["unit_cost"].isna(), "sku"].unique().tolist())
    df["has_cost"] = df["unit_cost"].notna()
    df["line_cogs"] = df["unit_cost"].fillna(0.0) * df["qty"]

    orders = df.groupby("order_sn", as_index=False).agg(
        created_at=("created_at", "first"),
        marketplace_status=("marketplace_status", "first"),
        gross_revenue=("line_gross", "sum"),
        seller_discount=("seller_discount", "first"),
        commission_fee=("commission_fee", "first"),
        service_fee=("service_fee", "first"),
        transaction_fee=("transaction_fee", "first"),
        shipping_cost_seller=("shipping_cost_seller", "first"),
        amount_released=("amount_released", "first"),
        cogs=("line_cogs", "sum"),
        cost_complete=("has_cost", "all"),
        buyer_name=("buyer_name", "first"),
        ship_address=("ship_address", "first"),
        carrier=("carrier", "first"),
        tracking_no=("tracking_no", "first"),
    )

    orders["marketplace_fees"] = (
        orders["commission_fee"] + orders["service_fee"] + orders["transaction_fee"]
    )
    computed_net = (
        orders["gross_revenue"] - orders["seller_discount"]
        - orders["marketplace_fees"] - orders["shipping_cost_seller"]
    )
    # valor liberado pela Shopee é a fonte da verdade quando existe
    orders["net_received"] = orders["amount_released"].where(orders["amount_released"] > 0, computed_net)
    orders["net_profit"] = orders["net_received"] - orders["cogs"]
    orders[MONEY_FIELDS] = orders[MONEY_FIELDS].round(2)

    status_l = orders["marketplace_status"].str.lower()
    orders["is_cancelled"] = status_l.isin(CANCELLED)
    orders["fulfillment_status"] = "pending"
    orders.loc[status_l.isin(SHIPPED), "fulfillment_status"] = "shipped"
    orders.loc[orders["is_cancelled"], "fulfillment_status"] = "cancelled"

    return TransformResult(orders=orders, items=df, unmapped_skus=unmapped)
