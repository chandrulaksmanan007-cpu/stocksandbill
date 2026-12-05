"""Tax models — TaxSlab, TaxGroup."""
import json
from app.extensions import db
from app.models.base import TenantScopedBase


class TaxSlab(TenantScopedBase, db.Model):
    """GST tax slab (e.g., GST 18%)."""
    __tablename__ = 'tax_slabs'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    cgst_rate = db.Column(db.Numeric(precision=12, scale=2), nullable=False, default=0)
    sgst_rate = db.Column(db.Numeric(precision=12, scale=2), nullable=False, default=0)
    igst_rate = db.Column(db.Numeric(precision=12, scale=2), nullable=False, default=0)
    cess_rate = db.Column(db.Numeric(precision=12, scale=2), nullable=False, default=0)

    def __repr__(self):
        return f'<TaxSlab {self.name}>'


class TaxGroup(TenantScopedBase, db.Model):
    """Tax group for combo items with multiple slabs."""
    __tablename__ = 'tax_groups'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    slab_ids = db.Column(db.Text, default='[]')  # JSON array of TaxSlab IDs

    def get_slab_ids(self) -> list:
        return json.loads(self.slab_ids) if self.slab_ids else []

    def set_slab_ids(self, ids: list):
        self.slab_ids = json.dumps(ids)

    def __repr__(self):
        return f'<TaxGroup {self.name}>'
