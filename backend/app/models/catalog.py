"""Catalog models — Category, Product, Variant."""
from app.extensions import db
from app.models.base import TenantScopedBase


class Category(TenantScopedBase, db.Model):
    """Product category with optional self-referencing parent."""
    __tablename__ = 'categories'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    parent_id = db.Column(db.Integer, db.ForeignKey('categories.id'), nullable=True)

    # Self-referential relationship
    children = db.relationship('Category', backref=db.backref('parent', remote_side='Category.id'), lazy='dynamic')
    products = db.relationship('Product', backref='category', lazy='dynamic')

    def __repr__(self):
        return f'<Category {self.name}>'


class Product(TenantScopedBase, db.Model):
    """Product catalog entry."""
    __tablename__ = 'products'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(300), nullable=False)
    sku = db.Column(db.String(100), nullable=True)
    barcode = db.Column(db.String(100), nullable=True, index=True)
    hsn_code = db.Column(db.String(20), nullable=True)
    category_id = db.Column(db.Integer, db.ForeignKey('categories.id'), nullable=True)
    tax_slab_id = db.Column(db.Integer, db.ForeignKey('tax_slabs.id'), nullable=True)
    mrp = db.Column(db.Numeric(precision=12, scale=2), nullable=False, default=0)
    selling_price = db.Column(db.Numeric(precision=12, scale=2), nullable=False, default=0)
    track_inventory = db.Column(db.Boolean, default=True)
    is_active = db.Column(db.Boolean, default=True)

    # Relationships
    tax_slab = db.relationship('TaxSlab', backref='products')
    variants = db.relationship('Variant', backref='product', lazy='dynamic', cascade='all, delete-orphan')
    line_items = db.relationship('SaleLineItem', backref='product', lazy='dynamic')

    __table_args__ = (
        db.UniqueConstraint('sku', 'tenant_id', name='uq_product_sku_tenant'),
    )

    def __repr__(self):
        return f'<Product {self.name}>'


class Variant(TenantScopedBase, db.Model):
    """Product variant (e.g., size, color)."""
    __tablename__ = 'variants'

    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.Integer, db.ForeignKey('products.id'), nullable=False)
    name = db.Column(db.String(200), nullable=False)
    sku = db.Column(db.String(100), nullable=True)
    barcode = db.Column(db.String(100), nullable=True, index=True)
    price_override = db.Column(db.Numeric(precision=12, scale=2), nullable=True)

    def __repr__(self):
        return f'<Variant {self.name}>'
