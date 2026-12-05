"""Retail-specific services — barcode validation, invoice formatting."""
import re


def validate_barcode(code: str) -> bool:
    """Validate a barcode (EAN-13, EAN-8, UPC-A)."""
    if not code:
        return False
    code = code.strip()
    if not code.isdigit():
        return False
    if len(code) in (8, 12, 13):
        return True
    return False


def format_invoice_number(outlet_id: int, sequence: int) -> str:
    """Generate a formatted invoice number.

    Format: OUT{outlet_id:03d}-INV-{sequence:06d}
    Example: OUT001-INV-000001
    """
    return f"OUT{outlet_id:03d}-INV-{sequence:06d}"
