"""Unit tests for GST tax engine."""
from decimal import Decimal
from types import SimpleNamespace
from app.services.tax_engine import calculate_line_tax, reverse_calculate_tax


def _slab(cgst=0, sgst=0, igst=0, cess=0):
    return SimpleNamespace(
        cgst_rate=Decimal(str(cgst)),
        sgst_rate=Decimal(str(sgst)),
        igst_rate=Decimal(str(igst)),
        cess_rate=Decimal(str(cess)),
    )


def test_gst_slabs_exclusive():
    # GST 5%
    res5 = calculate_line_tax(Decimal('100.00'), 2, _slab(2.5, 2.5))
    assert res5['taxable_amount'] == Decimal('200.00')
    assert res5['cgst'] == Decimal('5.00')
    assert res5['sgst'] == Decimal('5.00')
    assert res5['total_tax'] == Decimal('10.00')
    assert res5['total_with_tax'] == Decimal('210.00')

    # GST 12%
    res12 = calculate_line_tax(Decimal('100.00'), 1, _slab(6, 6))
    assert res12['total_tax'] == Decimal('12.00')

    # GST 18%
    res18 = calculate_line_tax(Decimal('100.00'), 1, _slab(9, 9))
    assert res18['cgst'] == Decimal('9.00')
    assert res18['sgst'] == Decimal('9.00')
    assert res18['total_with_tax'] == Decimal('118.00')

    # GST 28% + Cess
    res28 = calculate_line_tax(Decimal('100.00'), 1, _slab(14, 14, cess=2))
    assert res28['total_tax'] == Decimal('30.00')


def test_gst_inclusive_and_reverse_calc():
    slab18 = _slab(9, 9)
    base = reverse_calculate_tax(Decimal('118.00'), slab18)
    assert base == Decimal('100.00')

    res = calculate_line_tax(Decimal('118.00'), 1, slab18, is_inclusive=True)
    assert res['taxable_amount'] == Decimal('100.00')
    assert res['total_tax'] == Decimal('18.00')
    assert res['total_with_tax'] == Decimal('118.00')
