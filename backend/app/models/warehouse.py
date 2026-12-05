"""Warehouse model — WarehouseEntry (what, where, whom, when, current_stock)."""
from datetime import datetime, timezone
from app.extensions import db
from app.models.base import TenantScopedBase


class WarehouseEntry(TenantScopedBase, db.Model):
    """Warehouse stock record tracking what, where, whom, when, and current stock."""
    __tablename__ = 'warehouse_entries'

    id = db.Column(db.Integer, primary_key=True)
    what = db.Column(db.String(300), nullable=False)
    where = db.Column(db.String(200), nullable=False)
    whom = db.Column(db.String(200), nullable=False)
    when = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc).replace(tzinfo=None),
        nullable=False,
    )
    current_stock = db.Column(db.Numeric(precision=12, scale=2), nullable=False, default=0)
    product_id = db.Column(db.Integer, db.ForeignKey('products.id'), nullable=True)
    notes = db.Column(db.Text, nullable=True)

    def __repr__(self):
        return f'<WarehouseEntry {self.what} @ {self.where}>'
