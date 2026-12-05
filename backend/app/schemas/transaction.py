"""Transaction schemas — Sale, SaleCreate, SaleLineItem, Hold."""
from marshmallow import Schema, fields, validate, EXCLUDE
from app.schemas.fields import NumericDecimal


class ProductSummarySchema(Schema):
    """Lightweight product info embedded in sale line items."""
    id = fields.Integer(dump_only=True)
    name = fields.String()
    sku = fields.String(allow_none=True)
    barcode = fields.String(allow_none=True)
    hsn_code = fields.String(allow_none=True)
    selling_price = NumericDecimal()


class SaleLineItemSchema(Schema):
    """Sale line item response schema."""
    id = fields.Integer(dump_only=True)
    sale_id = fields.Integer(dump_only=True)
    product_id = fields.Integer(required=True)
    variant_id = fields.Integer(allow_none=True)
    qty = NumericDecimal(required=True)
    unit_price = NumericDecimal(dump_only=True)
    discount_amount = NumericDecimal()
    tax_amount = NumericDecimal(dump_only=True)
    cgst = NumericDecimal(dump_only=True)
    sgst = NumericDecimal(dump_only=True)
    igst = NumericDecimal(dump_only=True)
    line_total = NumericDecimal(dump_only=True)
    hsn_code = fields.String(dump_only=True)
    product = fields.Nested(ProductSummarySchema, dump_only=True)


class SaleLineItemCreateSchema(Schema):
    """Line item in a sale creation request."""
    class Meta:
        unknown = EXCLUDE

    product_id = fields.Integer(required=True)
    variant_id = fields.Integer(allow_none=True, load_default=None)
    qty = NumericDecimal(required=True)
    unit_price = NumericDecimal(required=False, allow_none=True)
    discount_pct = NumericDecimal(load_default='0')
    discount_amt = NumericDecimal(load_default='0')
    discount_amount = NumericDecimal(load_default='0')


class SaleCreateSchema(Schema):
    """Sale creation request schema."""
    class Meta:
        unknown = EXCLUDE

    line_items = fields.List(
        fields.Nested(SaleLineItemCreateSchema),
        required=True,
        validate=validate.Length(min=1),
    )
    payment_method = fields.String(
        required=True,
        validate=validate.OneOf(['cash', 'card', 'upi', 'split']),
    )
    payment_details = fields.Dict(load_default={})
    shift_id = fields.Integer(allow_none=True, load_default=None)
    staff_id = fields.Integer(allow_none=True, load_default=None)
    staff_name = fields.String(allow_none=True, load_default=None)
    idempotency_key = fields.String(allow_none=True, load_default=None)


class SaleSchema(Schema):
    """Sale response schema."""
    id = fields.Integer(dump_only=True)
    invoice_number = fields.String()
    outlet_id = fields.Integer()
    user_id = fields.Integer()
    shift_id = fields.Integer(allow_none=True)
    staff_id = fields.Integer(allow_none=True)
    staff_name = fields.String(allow_none=True)
    subtotal = NumericDecimal()
    tax_total = NumericDecimal()
    discount_total = NumericDecimal()
    grand_total = NumericDecimal()
    payment_method = fields.String()
    payment_details = fields.Method('get_payment_details_dict')
    status = fields.String()
    idempotency_key = fields.String(allow_none=True)
    held_at = fields.DateTime(allow_none=True)
    completed_at = fields.DateTime(allow_none=True)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)
    line_items = fields.List(fields.Nested(SaleLineItemSchema), dump_only=True)

    def get_payment_details_dict(self, obj):
        return obj.get_payment_details() if hasattr(obj, 'get_payment_details') else {}


class HoldSchema(Schema):
    """Hold sale request schema."""
    class Meta:
        unknown = EXCLUDE

    line_items = fields.List(
        fields.Nested(SaleLineItemCreateSchema),
        required=True,
        validate=validate.Length(min=1),
    )
    hold_note = fields.String(allow_none=True, load_default='')
