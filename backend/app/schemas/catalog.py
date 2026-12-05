"""Catalog schemas — Product, Category, Variant, TaxSlab."""
from marshmallow import Schema, fields, validate, EXCLUDE
from app.schemas.fields import NumericDecimal


class CategorySchema(Schema):
    """Category response schema."""
    id = fields.Integer(dump_only=True)
    name = fields.String(required=True)
    parent_id = fields.Integer(allow_none=True)
    tenant_id = fields.Integer(dump_only=True)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)


class TaxSlabSchema(Schema):
    """Tax slab response schema."""
    id = fields.Integer(dump_only=True)
    name = fields.String(required=True)
    cgst_rate = NumericDecimal()
    sgst_rate = NumericDecimal()
    igst_rate = NumericDecimal()
    cess_rate = NumericDecimal()
    tenant_id = fields.Integer(dump_only=True)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)


class VariantSchema(Schema):
    """Variant response schema."""
    id = fields.Integer(dump_only=True)
    product_id = fields.Integer()
    name = fields.String(required=True)
    sku = fields.String(allow_none=True)
    barcode = fields.String(allow_none=True)
    price_override = NumericDecimal(allow_none=True)


class ProductSchema(Schema):
    """Product response schema."""
    id = fields.Integer(dump_only=True)
    name = fields.String()
    sku = fields.String(allow_none=True)
    barcode = fields.String(allow_none=True)
    hsn_code = fields.String(allow_none=True)
    category_id = fields.Integer(allow_none=True)
    tax_slab_id = fields.Integer(allow_none=True)
    mrp = NumericDecimal()
    selling_price = NumericDecimal()
    track_inventory = fields.Boolean()
    is_active = fields.Boolean()
    tenant_id = fields.Integer(dump_only=True)
    outlet_id = fields.Integer(dump_only=True)
    stock_balance = fields.Method('get_stock_balance')
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)
    variants = fields.List(fields.Nested(VariantSchema), dump_only=True)
    tax_slab = fields.Nested(TaxSlabSchema, dump_only=True)
    category = fields.Nested(CategorySchema, dump_only=True)

    def get_stock_balance(self, obj):
        if hasattr(obj, '_stock_balance'):
            return float(obj._stock_balance)
        from flask import g
        outlet_id = getattr(g, 'outlet_id', None) or obj.outlet_id or 1
        from app.services.inventory_service import get_stock
        return float(get_stock(obj.id, outlet_id))


class ProductCreateSchema(Schema):
    """Product creation request schema."""
    class Meta:
        unknown = EXCLUDE

    name = fields.String(required=True, validate=validate.Length(min=1, max=300))
    sku = fields.String(allow_none=True, load_default=None)
    barcode = fields.String(allow_none=True, load_default=None)
    hsn_code = fields.String(allow_none=True, load_default=None)
    category_id = fields.Integer(allow_none=True, load_default=None)
    tax_slab_id = fields.Integer(allow_none=True, load_default=None)
    mrp = NumericDecimal(required=True)
    selling_price = NumericDecimal(required=True)
    track_inventory = fields.Boolean(load_default=True)
    is_active = fields.Boolean(load_default=True)
    opening_stock = NumericDecimal(required=False, allow_none=True, load_default=None)
