"""Tax engine — GST calculation with Decimal precision.

Pure business logic — no Flask imports.
"""
from decimal import Decimal
from app.core.decimal_utils import round_currency, to_decimal


def calculate_line_tax(price, qty, tax_slab, is_inclusive: bool = False) -> dict:
    """Calculate tax for a line item.

    Args:
        price: Unit price (Decimal or numeric)
        qty: Quantity (Decimal or numeric)
        tax_slab: TaxSlab model instance with cgst_rate, sgst_rate, igst_rate, cess_rate
        is_inclusive: If True, price includes tax (MRP); if False, price is base price

    Returns:
        dict with cgst, sgst, igst, cess, total_tax, taxable_amount, total_with_tax
    """
    price = to_decimal(price)
    qty = to_decimal(qty)
    cgst_rate = to_decimal(tax_slab.cgst_rate)
    sgst_rate = to_decimal(tax_slab.sgst_rate)
    igst_rate = to_decimal(tax_slab.igst_rate)
    cess_rate = to_decimal(tax_slab.cess_rate)

    total_rate = cgst_rate + sgst_rate + igst_rate + cess_rate
    line_value = round_currency(price * qty)

    if is_inclusive and total_rate > Decimal('0'):
        # Reverse-calculate base price from inclusive price
        taxable_amount = round_currency(
            line_value * Decimal('100') / (Decimal('100') + total_rate)
        )
    else:
        taxable_amount = line_value

    cgst = round_currency(taxable_amount * cgst_rate / Decimal('100'))
    sgst = round_currency(taxable_amount * sgst_rate / Decimal('100'))
    igst = round_currency(taxable_amount * igst_rate / Decimal('100'))
    cess = round_currency(taxable_amount * cess_rate / Decimal('100'))
    total_tax = round_currency(cgst + sgst + igst + cess)

    return {
        'taxable_amount': taxable_amount,
        'cgst': cgst,
        'sgst': sgst,
        'igst': igst,
        'cess': cess,
        'total_tax': total_tax,
        'total_with_tax': round_currency(taxable_amount + total_tax),
    }


def reverse_calculate_tax(mrp, tax_slab) -> Decimal:
    """Reverse-calculate base price from MRP (tax-inclusive price).

    Args:
        mrp: Maximum retail price (inclusive of all taxes)
        tax_slab: TaxSlab model instance

    Returns:
        Base price (Decimal) before tax
    """
    mrp = to_decimal(mrp)
    total_rate = (
        to_decimal(tax_slab.cgst_rate) +
        to_decimal(tax_slab.sgst_rate) +
        to_decimal(tax_slab.igst_rate) +
        to_decimal(tax_slab.cess_rate)
    )

    if total_rate == Decimal('0'):
        return mrp

    base_price = round_currency(
        mrp * Decimal('100') / (Decimal('100') + total_rate)
    )
    return base_price
