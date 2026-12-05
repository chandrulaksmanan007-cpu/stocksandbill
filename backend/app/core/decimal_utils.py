"""Decimal utility functions for currency math — never use float."""
from decimal import Decimal, ROUND_HALF_EVEN, InvalidOperation


def round_currency(value: Decimal) -> Decimal:
    """Round to 2 decimal places using banker's rounding."""
    if not isinstance(value, Decimal):
        value = Decimal(str(value))
    return value.quantize(Decimal('0.01'), rounding=ROUND_HALF_EVEN)


def safe_multiply(a, b) -> Decimal:
    """Multiply two values, ensuring Decimal math."""
    try:
        a = Decimal(str(a)) if not isinstance(a, Decimal) else a
        b = Decimal(str(b)) if not isinstance(b, Decimal) else b
        return round_currency(a * b)
    except (InvalidOperation, ValueError):
        raise ValueError(f'Cannot multiply {a} by {b}')


def safe_divide(a, b) -> Decimal:
    """Divide two values, ensuring Decimal math."""
    try:
        a = Decimal(str(a)) if not isinstance(a, Decimal) else a
        b = Decimal(str(b)) if not isinstance(b, Decimal) else b
        if b == Decimal('0'):
            raise ValueError('Division by zero')
        return round_currency(a / b)
    except (InvalidOperation, ValueError) as e:
        raise ValueError(f'Cannot divide {a} by {b}: {e}')


def to_decimal(value) -> Decimal:
    """Convert a value to Decimal safely."""
    if isinstance(value, Decimal):
        return value
    if value is None:
        return Decimal('0')
    return Decimal(str(value))
