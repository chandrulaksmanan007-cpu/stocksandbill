"""Shift models — Shift, CashMovement."""
from datetime import datetime, timezone
from app.extensions import db
from app.models.base import TenantScopedBase


class Shift(TenantScopedBase, db.Model):
    """Cash register shift."""
    __tablename__ = 'shifts'

    id = db.Column(db.Integer, primary_key=True)
    # outlet_id from TenantScopedBase
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    opened_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    closed_at = db.Column(db.DateTime, nullable=True)
    opening_balance = db.Column(db.Numeric(precision=12, scale=2), nullable=False, default=0)
    closing_balance = db.Column(db.Numeric(precision=12, scale=2), nullable=True)
    expected_balance = db.Column(db.Numeric(precision=12, scale=2), nullable=True)
    variance = db.Column(db.Numeric(precision=12, scale=2), nullable=True)
    status = db.Column(
        db.String(20),
        nullable=False,
        default='open',
    )  # 'open', 'closed'
    notes = db.Column(db.Text, nullable=True)

    # Relationships
    cash_movements = db.relationship('CashMovement', backref='shift', lazy='dynamic', cascade='all, delete-orphan')
    sales = db.relationship('Sale', backref='shift', lazy='dynamic')

    def __repr__(self):
        return f'<Shift {self.id} status={self.status}>'


class CashMovement(TenantScopedBase, db.Model):
    """Cash in/out movements during a shift."""
    __tablename__ = 'cash_movements'

    id = db.Column(db.Integer, primary_key=True)
    shift_id = db.Column(db.Integer, db.ForeignKey('shifts.id'), nullable=False)
    type = db.Column(
        db.String(20),
        nullable=False,
    )  # 'cash_in', 'cash_out', 'sale'
    amount = db.Column(db.Numeric(precision=12, scale=2), nullable=False)
    reason = db.Column(db.String(500), nullable=True)

    def __repr__(self):
        return f'<CashMovement shift={self.shift_id} type={self.type} amount={self.amount}>'
