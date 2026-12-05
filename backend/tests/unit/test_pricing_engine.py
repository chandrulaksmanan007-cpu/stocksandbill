"""Unit tests for pricing engine."""
from decimal import Decimal
from types import SimpleNamespace
from app.services.pricing_engine import calculate_line_total


def _product(price='100.00', cgst=9, sgst=9):
    slab = SimpleNamespace(
        cgst_rate=Decimal(str(cgst)),
        sgst_rate=Decimal(str(sgst)),
        igst_rate=Decimal('0'),
        cess_rate=Decimal('0'),
    )
    return SimpleNamespace(
        selling_price=Decimal(price),
        hsn_code='85444900',
        tax_slab=slab,
    )


def test_zero_discount():
    res = calculate_line_total(_product('100.00'), 2)
    assert res['gross'] == Decimal('200.00')
    assert res['discount'] == Decimal('0')
    assert res['taxable_amount'] == Decimal('200.00')
    assert res['tax_details']['total_tax'] == Decimal('36.00')
    assert res['line_total'] == Decimal('236.00')


def test_percentage_discount():
    res = calculate_line_total(_product('100.00'), 2, discount_pct=10)
    assert res['discount'] == Decimal('20.00')
    assert res['taxable_amount'] == Decimal('180.00')
    assert res['tax_details']['total_tax'] == Decimal('32.40')
    assert res['line_total'] == Decimal('212.40')


def test_flat_discount():
    res = calculate_line_total(_product('100.00'), 2, discount_amt=50)
    assert res['discount'] == Decimal('50.00')
    assert res['taxable_amount'] == Decimal('150.00')
    assert res['tax_details']['total_tax'] == Decimal('27.00')
    assert res['line_total'] == Decimal('177.00')
