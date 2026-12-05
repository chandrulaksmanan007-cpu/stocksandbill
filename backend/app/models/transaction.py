"""Transaction models — Sale, SaleLineItem, HoldRecall."""
import json
from datetime import datetime, timezone
from app.extensions import db
from app.models.base import TenantScopedBase


class Sale(TenantScopedBase, db.Model):
    """Sales transaction."""
    __tablename__ = 'sales'

    id = db.Column(db.Integer, primary_key=True)
    invoice_number = db.Column(db.String(50), unique=True, nullable=False, index=True)
    # outlet_id from TenantScopedBase
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    shift_id = db.Column(db.Integer, db.ForeignKey('shifts.id'), nullable=True)
    staff_id = db.Column(db.Integer, db.ForeignKey('staff_members.id'), nullable=True)
    staff_name = db.Column(db.String(200), nullable=True)
    subtotal = db.Column(db.Numeric(precision=12, scale=2), nullable=False, default=0)
    tax_total = db.Column(db.Numeric(precision=12, scale=2), nullable=False, default=0)
    discount_total = db.Column(db.Numeric(precision=12, scale=2), nullable=False, default=0)
    grand_total = db.Column(db.Numeric(precision=12, scale=2), nullable=False, default=0)
    payment_method = db.Column(
        db.String(20),
        nullable=False,
        default='cash',
    )  # 'cash', 'card', 'upi', 'split'
    payment_details = db.Column(db.Text, default='{}')  # JSON
    status = db.Column(
        db.String(20),
        nullable=False,
        default='completed',
    )  # 'completed', 'held', 'voided', 'returned'
    idempotency_key = db.Column(db.String(255), unique=True, nullable=True)
    held_at = db.Column(db.DateTime, nullable=True)
    completed_at = db.Column(db.DateTime, nullable=True)

    # Relationships
    line_items = db.relationship('SaleLineItem', backref='sale', lazy='dynamic', cascade='all, delete-orphan')
    seller = db.relationship('User', backref='sales')
    hold_recalls = db.relationship('HoldRecall', backref='sale', lazy='dynamic')

    def get_payment_details(self) -> dict:
        return json.loads(self.payment_details) if self.payment_details else {}

    def set_payment_details(self, details: dict):
        self.payment_details = json.dumps(details)

    def __repr__(self):
        return f'<Sale {self.invoice_number}>'


class SaleLineItem(TenantScopedBase, db.Model):
    """Individual line item in a sale."""
    __tablename__ = 'sale_line_items'

    id = db.Column(db.Integer, primary_key=True)
    sale_id = db.Column(db.Integer, db.ForeignKey('sales.id'), nullable=False)
    product_id = db.Column(db.Integer, db.ForeignKey('products.id'), nullable=False)
    variant_id = db.Column(db.Integer, db.ForeignKey('variants.id'), nullable=True)
    qty = db.Column(db.Numeric(precision=12, scale=2), nullable=False)
    unit_price = db.Column(db.Numeric(precision=12, scale=2), nullable=False)
    discount_amount = db.Column(db.Numeric(precision=12, scale=2), nullable=False, default=0)
    tax_amount = db.Column(db.Numeric(precision=12, scale=2), nullable=False, default=0)
    cgst = db.Column(db.Numeric(precision=12, scale=2), nullable=False, default=0)
    sgst = db.Column(db.Numeric(precision=12, scale=2), nullable=False, default=0)
    igst = db.Column(db.Numeric(precision=12, scale=2), nullable=False, default=0)
    line_total = db.Column(db.Numeric(precision=12, scale=2), nullable=False, default=0)
    hsn_code = db.Column(db.String(20), nullable=True)

    def __repr__(self):
        return f'<SaleLineItem sale={self.sale_id} product={self.product_id}>'


class HoldRecall(TenantScopedBase, db.Model):
    """Hold and recall tracking for sales."""
    __tablename__ = 'hold_recalls'

    id = db.Column(db.Integer, primary_key=True)
    sale_id = db.Column(db.Integer, db.ForeignKey('sales.id'), nullable=False)
    hold_note = db.Column(db.String(500), nullable=True)
    recalled_at = db.Column(db.DateTime, nullable=True)

    def __repr__(self):
        return f'<HoldRecall sale={self.sale_id}>'
