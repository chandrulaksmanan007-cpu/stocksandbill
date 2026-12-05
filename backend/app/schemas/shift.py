"""Shift schemas — ShiftOpen, ShiftClose, CashMovement."""
from marshmallow import Schema, fields, validate, EXCLUDE
from app.schemas.fields import NumericDecimal
from app.schemas.auth import UserSchema


class ShiftOpenSchema(Schema):
    """Open shift request schema."""
    class Meta:
        unknown = EXCLUDE

    opening_balance = NumericDecimal(required=True)
    notes = fields.String(allow_none=True, load_default=None)


class ShiftCloseSchema(Schema):
    """Close shift request schema."""
    class Meta:
        unknown = EXCLUDE

    closing_balance = NumericDecimal(required=True)
    denominations = fields.Dict(load_default={})
    notes = fields.String(allow_none=True, load_default=None)


class CashMovementSchema(Schema):
    """Cash movement request schema."""
    class Meta:
        unknown = EXCLUDE

    type = fields.String(required=True, validate=validate.OneOf(['cash_in', 'cash_out']))
    amount = NumericDecimal(required=True)
    reason = fields.String(required=True)


class CashMovementResponseSchema(Schema):
    """Cash movement response schema."""
    id = fields.Integer(dump_only=True)
    shift_id = fields.Integer()
    type = fields.String()
    amount = NumericDecimal()
    reason = fields.String()
    created_at = fields.DateTime(dump_only=True)


class ShiftSchema(Schema):
    """Shift response schema."""
    id = fields.Integer(dump_only=True)
    outlet_id = fields.Integer()
    user_id = fields.Integer()
    opened_at = fields.DateTime()
    closed_at = fields.DateTime(allow_none=True)
    opening_balance = NumericDecimal()
    closing_balance = NumericDecimal(allow_none=True)
    expected_balance = NumericDecimal(allow_none=True)
    variance = NumericDecimal(allow_none=True)
    status = fields.String()
    notes = fields.String(allow_none=True)
    user = fields.Nested(UserSchema, dump_only=True)
    cash_movements = fields.List(fields.Nested(CashMovementResponseSchema), dump_only=True)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)
