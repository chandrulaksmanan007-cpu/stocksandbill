"""Pricing engine — calculates line totals with discounts and tax.

Pure business logic — no Flask imports.
"""
from decimal import Decimal
from app.core.decimal_utils import round_currency, to_decimal
from app.services.tax_engine import calculate_line_tax


def calculate_line_total(product, qty, discount_pct=0, discount_amt=0, tax_slab=None) -> dict:
    """Calculate the total for a single line item.

    Args:
        product: Product model instance (needs selling_price, hsn_code)
        qty: Quantity
        discount_pct: Discount percentage (0-100)
        discount_amt: Flat discount amount
        tax_slab: TaxSlab model instance (uses product.tax_slab if None)

    Returns:
        dict with unit_price, discount, taxable_amount, tax_details, line_total, hsn_code
    """
    qty = to_decimal(qty)
    discount_pct = to_decimal(discount_pct)
    discount_amt = to_decimal(discount_amt)
    unit_price = to_decimal(product.selling_price)

    # Calculate gross line value
    gross = round_currency(unit_price * qty)

    # Apply discount
    if discount_pct > Decimal('0'):
        discount = round_currency(gross * discount_pct / Decimal('100'))
    elif discount_amt > Decimal('0'):
        discount = round_currency(discount_amt)
    else:
        discount = Decimal('0')

    taxable_amount = round_currency(gross - discount)

    # Calculate tax
    slab = tax_slab or product.tax_slab
    tax_details = {
        'cgst': Decimal('0'),
        'sgst': Decimal('0'),
        'igst': Decimal('0'),
        'cess': Decimal('0'),
        'total_tax': Decimal('0'),
    }

    if slab:
        tax_result = calculate_line_tax(
            price=taxable_amount / qty if qty > 0 else Decimal('0'),
            qty=qty,
            tax_slab=slab,
            is_inclusive=False,
        )
        tax_details = {
            'cgst': tax_result['cgst'],
            'sgst': tax_result['sgst'],
            'igst': tax_result['igst'],
            'cess': tax_result['cess'],
            'total_tax': tax_result['total_tax'],
        }

    line_total = round_currency(taxable_amount + tax_details['total_tax'])

    return {
        'unit_price': unit_price,
        'qty': qty,
        'gross': gross,
        'discount': discount,
        'taxable_amount': taxable_amount,
        'tax_details': tax_details,
        'line_total': line_total,
        'hsn_code': product.hsn_code,
    }
