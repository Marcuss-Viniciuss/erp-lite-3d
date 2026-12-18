"""Teste ponta a ponta: CSV → ETL → banco → baixa de estoque (SQLite em memória)."""
from pathlib import Path

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models  # noqa: F401
from app.db.base import Base
from app.models import Filament, Order, StockMovement
from app.services.etl.shopee_etl import ETLValidationError, run_import
from scripts.seed import seed

SAMPLE = (Path(__file__).parents[2] / "samples" / "shopee_sample.csv").read_bytes()

# gramas que o CSV de exemplo consome (pedidos cancelados não contam)
CONSUMED = {"PLA Preto": 1566, "PLA Branco": 1815, "PETG Preto": 1680, "PETG Azul": 240}


@pytest.fixture()
def db():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with sessionmaker(bind=engine, expire_on_commit=False)() as session:
        seed(session)
        yield session


def _stock(db):
    return {f.label: f.stock_g for f in db.scalars(select(Filament))}


def test_import_deducts_stock_from_bom(db):
    before = _stock(db)
    summary = run_import(db, "sample.csv", SAMPLE)

    assert summary.orders_created == 45
    assert summary.unmapped_skus == ["TESTE-XYZ"]
    after = _stock(db)
    for label, grams in CONSUMED.items():
        assert before[label] - after[label] == grams
    assert db.scalar(select(Order).where(Order.cost_complete.is_(False))) is not None


def test_same_file_cannot_be_imported_twice(db):
    run_import(db, "sample.csv", SAMPLE)
    with pytest.raises(ETLValidationError):
        run_import(db, "sample.csv", SAMPLE)


def test_reimport_of_changed_file_does_not_double_deduct(db):
    run_import(db, "sample.csv", SAMPLE)
    after_first = _stock(db)
    summary = run_import(db, "sample_v2.csv", SAMPLE + b"\r\n")  # hash diferente, mesmos pedidos

    assert summary.orders_created == 0 and summary.orders_updated == 45
    assert _stock(db) == after_first
    movements = db.scalars(select(StockMovement).where(StockMovement.reason == "ORDER")).all()
    assert sum(m.delta_g for m in movements) == -sum(CONSUMED.values())
