from sqlalchemy.orm import Session

from app.models import OperationalSettings


def get_operational_settings(db: Session) -> OperationalSettings:
    settings = db.get(OperationalSettings, 1)
    if settings is None:
        settings = OperationalSettings(
            id=1, currency_symbol="R$", energy_cost_kwh=0.75, labor_cost_hour=10,
            failure_rate_pct=10, marketplace_rate_pct=20, tax_rate_pct=5.5,
            marketplace_fixed_fee=4, markup_pct=200, printer_power_watts=0,
            printer_cost_hour=0,
        )
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings
