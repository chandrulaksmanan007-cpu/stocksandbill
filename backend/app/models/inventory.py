"""Inventory models — StockLedgerEntry (append-only), StockAdjustment."""
from datetime import datetime, timezone
from app.extensions import db
from app.models.base import TenantScopedBase


class StockLedgerEntry(TenantScopedBase, db.Model):
    """Append-only stock ledger. Never update or delete entries."""
    __tablename__ = 'stock_ledger_entries'

    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.Integer, db.ForeignKey('products.id'), nullable=False)
    variant_id = db.Column(db.Integer, db.ForeignKey('variants.id'), nullable=True)
    # outlet_id comes from TenantScopedBase but we ensure it's not null here
    qty_change = db.Column(db.Numeric(precision=12, scale=2), nullable=False)
    running_balance = db.Column(db.Numeric(precision=12, scale=2), nullable=False)
    reference_type = db.Column(
        db.String(20),
        nullable=False,
    )  # 'sale', 'purchase', 'adjustment', 'opening'
    reference_id = db.Column(db.Integer, nullable=True)
    notes = db.Column(db.Text, nullable=True)

    # Relationships
    product = db.relationship('Product', backref='stock_entries')

    def __repr__(self):
        return f'<StockLedgerEntry product={self.product_id} qty_change={self.qty_change}>'


class StockAdjustment(TenantScopedBase, db.Model):
    """Manual stock adjustment record."""
    __tablename__ = 'stock_adjustments'

    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.Integer, db.ForeignKey('products.id'), nullable=False)
    variant_id = db.Column(db.Integer, db.ForeignKey('variants.id'), nullable=True)
    qty = db.Column(db.Numeric(precision=12, scale=2), nullable=False)
    reason = db.Column(db.String(500), nullable=True)
    adjusted_by = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)

    # Relationships
    product = db.relationship('Product', backref='adjustments')
    adjuster = db.relationship('User', backref='stock_adjustments')

    def __repr__(self):
        return f'<StockAdjustment product={self.product_id} qty={self.qty}>'
