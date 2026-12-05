"""Custom Marshmallow fields for Decimal-to-Number JSON serialization."""
from decimal import Decimal
from marshmallow import fields


class NumericDecimal(fields.Decimal):
    """Stores/loads as Decimal in Python, serializes as float (2 decimal places) in JSON."""

    def _serialize(self, value, attr, obj, **kwargs):
        if value is None:
            return None
        if isinstance(value, Decimal):
            return float(round(value, 2))
        return float(round(Decimal(str(value)), 2))
