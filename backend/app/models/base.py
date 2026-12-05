"""TenantScopedBase mixin — all tenant-owned models inherit from this."""
from datetime import datetime, timezone
from sqlalchemy import Integer, DateTime
from sqlalchemy.orm import declared_attr
from app.extensions import db


class TenantScopedBase:
    """Mixin that adds tenant_id, outlet_id, created_at, updated_at to all models."""

    @declared_attr
    def tenant_id(cls):
        return db.Column(Integer, db.ForeignKey('tenants.id'), nullable=False, index=True)

    outlet_id = db.Column(Integer, nullable=True, index=True)
    created_at = db.Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc).replace(tzinfo=None),
        nullable=False,
    )
    updated_at = db.Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc).replace(tzinfo=None),
        onupdate=lambda: datetime.now(timezone.utc).replace(tzinfo=None),
        nullable=False,
    )
