"""Gera samples/shopee_sample.csv com dados 100% FICTÍCIOS (nomes, endereços e rastreios inventados).

Uso: python samples/generate_sample.py
"""
import csv
import random
from datetime import datetime, timedelta
from pathlib import Path

random.seed(42)

PRODUCTS = {  # sku: (nome, preço)
    "VASO-ESP": ("Vaso Espiral Decorativo", 59.90),
    "SUP-CEL": ("Suporte de Celular Articulado", 34.90),
    "CHAV-3D": ("Chaveiro Personalizado", 14.90),
    "ORG-DESK": ("Organizador de Mesa Modular", 89.90),
    "LUM-LITO": ("Luminária Litofania", 129.90),
    "GANCHO-PETG": ("Gancho Multiuso (kit 4)", 39.90),
    "TESTE-XYZ": ("Produto sem ficha técnica", 24.90),  # SKU sem BOM de propósito
}
WEIGHTS = [18, 22, 25, 8, 6, 14, 3]
NAMES = ["Ana Souza", "Bruno Lima", "Carla Dias", "Diego Rocha", "Elaine Costa", "Fábio Nunes",
         "Gabriela Prado", "Heitor Alves", "Isabela Melo", "João Teixeira", "Karina Borges", "Lucas Faria"]
STREETS = ["Rua das Acácias", "Av. Central", "Rua do Comércio", "Alameda dos Ipês", "Rua Projetada 12"]
CITIES = ["Salvador - BA", "Feira de Santana - BA", "Recife - PE", "São Paulo - SP", "Belo Horizonte - MG"]
CARRIERS = ["Shopee Xpress", "Correios", "Jadlog"]

HEADER = [
    "ID do pedido", "Data de criação do pedido", "Status do pedido", "Número de referência SKU",
    "Nome do Produto", "Quantidade", "Preço original", "Desconto do vendedor", "Taxa de comissão",
    "Taxa de serviço", "Taxa de transação", "Frete pago pelo vendedor", "Valor liberado",
    "Nome do destinatário", "Endereço de entrega", "Transportadora", "Código de rastreio",
]


def brl(v: float) -> str:
    s = f"{v:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return f"R$ {s}"


rows = []
now = datetime(2026, 11, 12, 18, 0)
for i in range(1, 46):
    created = now - timedelta(days=random.randint(0, 24), hours=random.randint(0, 10), minutes=random.randint(0, 59))
    age_days = (now - created).days
    status = "Concluído" if age_days > 8 else ("Enviado" if age_days > 4 else "Pronto para envio")
    if i in (7, 31):
        status = "Cancelado"

    items = random.choices(list(PRODUCTS), weights=WEIGHTS, k=random.choice([1, 1, 1, 2, 3]))
    lines = {}
    for sku in items:
        lines[sku] = lines.get(sku, 0) + random.choice([1, 1, 2])

    gross = sum(PRODUCTS[s][1] * q for s, q in lines.items())
    discount = random.choice([0, 0, 0, 5.0, 10.0])
    commission = round((gross - discount) * 0.14, 2)
    transaction = round((gross - discount) * 0.02, 2)
    service = round(4.0 * len(lines), 2)
    ship_seller = random.choice([0, 0, 6.5, 9.9])
    released = round(gross - discount - commission - transaction - service - ship_seller, 2)
    if random.random() < 0.15 or status in ("Pronto para envio", "Cancelado"):
        released = 0.0  # ainda não liberado → ETL calcula pelo fallback

    order_sn = f"2611{random.randint(10**7, 10**8 - 1)}{i:02d}"
    carrier = random.choice(CARRIERS)
    tracking = f"BR26{random.randint(10**9, 10**10 - 1)}SH"
    name = random.choice(NAMES)
    addr = f"{random.choice(STREETS)}, {random.randint(10, 999)} - {random.choice(CITIES)} - CEP {random.randint(10000, 99999)}-{random.randint(100, 999)}"

    for sku, qty in lines.items():
        rows.append([
            order_sn, created.strftime("%d/%m/%Y %H:%M"), status, sku, PRODUCTS[sku][0], qty,
            brl(PRODUCTS[sku][1]), brl(discount), brl(commission), brl(service), brl(transaction),
            brl(ship_seller), brl(released), name, addr, carrier, tracking,
        ])

out = Path(__file__).with_name("shopee_sample.csv")
with out.open("w", newline="", encoding="utf-8-sig") as f:
    w = csv.writer(f, delimiter=";", quoting=csv.QUOTE_MINIMAL)
    w.writerow(HEADER)
    w.writerows(rows)
print(f"{len(rows)} linhas → {out}")
