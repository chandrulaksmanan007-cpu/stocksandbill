"""Ledger service — transaction recording, daily, tax, and shift reports.

Uses db from extensions but no Flask request/response objects.
"""
from datetime import datetime, date, timedelta
from decimal import Decimal
from app.extensions import db
from app.models.transaction import Sale, SaleLineItem
from app.models.catalog import Product
from app.models.shift import Shift, CashMovement
from app.core.decimal_utils import round_currency, to_decimal
from app.core.exceptions import NotFoundError
from app.schemas.transaction import SaleSchema
from app.schemas.shift import ShiftSchema

_sale_schema = SaleSchema()
_sales_schema = SaleSchema(many=True)
_shift_schema = ShiftSchema()


def record_transaction(sale) -> dict:
    """Record a completed transaction for reporting."""
    return {
        'sale_id': sale.id,
        'invoice_number': sale.invoice_number,
        'subtotal': float(round_currency(to_decimal(sale.subtotal))),
        'tax_total': float(round_currency(to_decimal(sale.tax_total))),
        'discount_total': float(round_currency(to_decimal(sale.discount_total))),
        'grand_total': float(round_currency(to_decimal(sale.grand_total))),
        'payment_method': sale.payment_method,
        'status': sale.status,
        'completed_at': sale.completed_at.isoformat() if sale.completed_at else None,
    }


def get_daily_summary(outlet_id: int, report_date: date, tenant_id: int) -> dict:
    """Get daily sales summary for an outlet (matches frontend DailySalesData)."""
    start_dt = datetime.combine(report_date, datetime.min.time())
    end_dt = start_dt + timedelta(days=1)

    sales = Sale.query.filter(
        Sale.tenant_id == tenant_id,
        Sale.outlet_id == outlet_id,
        Sale.status == 'completed',
        Sale.completed_at >= start_dt,
        Sale.completed_at < end_dt,
    ).order_by(Sale.completed_at.desc()).all()

    total_sales = Decimal('0')
    total_tax = Decimal('0')
    total_discounts = Decimal('0')
    payment_breakdown = {
        'cash': Decimal('0'),
        'card': Decimal('0'),
        'upi': Decimal('0'),
    }

    for sale in sales:
        total_sales += to_decimal(sale.grand_total)
        total_tax += to_decimal(sale.tax_total)
        total_discounts += to_decimal(sale.discount_total)
        method = sale.payment_method or 'cash'
        if method == 'split':
            details = sale.get_payment_details()
            for sub_method in ('cash', 'card', 'upi'):
                payment_breakdown[sub_method] += to_decimal(details.get(sub_method, 0))
        else:
            payment_breakdown[method] = payment_breakdown.get(method, Decimal('0')) + to_decimal(sale.grand_total)

    return {
        'date': report_date.isoformat(),
        'outlet_id': outlet_id,
        'total_sales': float(round_currency(total_sales)),
        'total_tax': float(round_currency(total_tax)),
        'total_discounts': float(round_currency(total_discounts)),
        'net_revenue': float(round_currency(total_sales - total_tax)),
        'transaction_count': len(sales),
        'sales': _sales_schema.dump(sales),
        'payment_breakdown': {k: float(round_currency(v)) for k, v in payment_breakdown.items()},
    }


def get_tax_summary(outlet_id: int, start_date: date, tenant_id: int,
                    end_date: date | None = None) -> dict:
    """Get tax summary grouped by HSN code and GST slab (matches frontend TaxSummaryData)."""
    if end_date is None:
        end_date = start_date

    start_dt = datetime.combine(start_date, datetime.min.time())
    end_dt = datetime.combine(end_date, datetime.min.time()) + timedelta(days=1)

    line_items = db.session.query(SaleLineItem).join(Sale).filter(
        Sale.tenant_id == tenant_id,
        Sale.outlet_id == outlet_id,
        Sale.status == 'completed',
        Sale.completed_at >= start_dt,
        Sale.completed_at < end_dt,
    ).all()

    hsn_summary = {}
    slab_summary = {}
    total_taxable = Decimal('0')
    total_cgst = Decimal('0')
    total_sgst = Decimal('0')
    total_igst = Decimal('0')
    grand_total_tax = Decimal('0')

    for li in line_items:
        hsn = li.hsn_code or 'N/A'
        if hsn not in hsn_summary:
            hsn_summary[hsn] = {
                'hsn_code': hsn,
                'taxable_value': Decimal('0'),
                'cgst': Decimal('0'),
                'sgst': Decimal('0'),
                'igst': Decimal('0'),
                'total_tax': Decimal('0'),
            }

        taxable = to_decimal(li.line_total) - to_decimal(li.tax_amount)
        cgst = to_decimal(li.cgst)
        sgst = to_decimal(li.sgst)
        igst = to_decimal(li.igst)
        tax_amt = to_decimal(li.tax_amount)

        entry = hsn_summary[hsn]
        entry['taxable_value'] += taxable
        entry['cgst'] += cgst
        entry['sgst'] += sgst
        entry['igst'] += igst
        entry['total_tax'] += tax_amt

        total_taxable += taxable
        total_cgst += cgst
        total_sgst += sgst
        total_igst += igst
        grand_total_tax += tax_amt

        # Slab label from product.tax_slab or inferred rate
        product = db.session.get(Product, li.product_id)
        slab_name = product.tax_slab.name if (product and product.tax_slab) else 'Unassigned'
        if slab_name not in slab_summary:
            slab_summary[slab_name] = {
                'slab': slab_name,
                'taxable_value': Decimal('0'),
                'total_tax': Decimal('0'),
            }
        slab_summary[slab_name]['taxable_value'] += taxable
        slab_summary[slab_name]['total_tax'] += tax_amt

    rows = [
        {k: float(round_currency(v)) if isinstance(v, Decimal) else v for k, v in e.items()}
        for e in hsn_summary.values()
    ]
    slab_breakdown = [
        {k: float(round_currency(v)) if isinstance(v, Decimal) else v for k, v in s.items()}
        for s in slab_summary.values()
    ]

    return {
        'start_date': start_date.isoformat(),
        'end_date': end_date.isoformat(),
        'outlet_id': outlet_id,
        'rows': rows,
        'slab_breakdown': slab_breakdown,
        'total_taxable': float(round_currency(total_taxable)),
        'total_cgst': float(round_currency(total_cgst)),
        'total_sgst': float(round_currency(total_sgst)),
        'total_igst': float(round_currency(total_igst)),
        'grand_total_tax': float(round_currency(grand_total_tax)),
    }


def get_shift_summary(shift_id: int, tenant_id: int) -> dict:
    """Get financial summary for a shift (matches frontend ShiftSummaryData)."""
    shift = Shift.query.filter_by(id=shift_id, tenant_id=tenant_id).first()
    if not shift:
        raise NotFoundError('Shift not found')

    sales = Sale.query.filter_by(
        shift_id=shift_id,
        tenant_id=tenant_id,
        status='completed',
    ).all()

    cash_sales = Decimal('0')
    card_sales = Decimal('0')
    upi_sales = Decimal('0')

    for sale in sales:
        amount = to_decimal(sale.grand_total)
        if sale.payment_method == 'cash':
            cash_sales += amount
        elif sale.payment_method == 'card':
            card_sales += amount
        elif sale.payment_method == 'upi':
            upi_sales += amount
        elif sale.payment_method == 'split':
            details = sale.get_payment_details()
            cash_sales += to_decimal(details.get('cash', 0))
            card_sales += to_decimal(details.get('card', 0))
            upi_sales += to_decimal(details.get('upi', 0))

    movements = CashMovement.query.filter_by(shift_id=shift_id).all()
    cash_in = Decimal('0')
    cash_out = Decimal('0')
    for m in movements:
        amount = to_decimal(m.amount)
        if m.type == 'cash_in':
            cash_in += amount
        elif m.type == 'cash_out':
            cash_out += amount

    opening = to_decimal(shift.opening_balance)
    expected = round_currency(opening + cash_sales + cash_in - cash_out)
    actual = to_decimal(shift.closing_balance) if shift.closing_balance is not None else expected
    variance = to_decimal(shift.variance) if shift.variance is not None else Decimal('0')

    return {
        'shift': _shift_schema.dump(shift),
        'opening_balance': float(round_currency(opening)),
        'cash_sales': float(round_currency(cash_sales)),
        'card_sales': float(round_currency(card_sales)),
        'upi_sales': float(round_currency(upi_sales)),
        'total_sales': float(round_currency(cash_sales + card_sales + upi_sales)),
        'cash_in': float(round_currency(cash_in)),
        'cash_out': float(round_currency(cash_out)),
        'expected_balance': float(expected),
        'actual_balance': float(round_currency(actual)),
        'variance': float(round_currency(variance)),
        'transaction_count': len(sales),
    }


def get_period_summary(outlet_id: int, period: str, ref_date: date, tenant_id: int) -> dict:
    """Get daily, monthly, or annual sales summary with chart series & top products."""
    if period == 'monthly':
        start_dt = datetime(ref_date.year, ref_date.month, 1)
        if ref_date.month == 12:
            end_dt = datetime(ref_date.year + 1, 1, 1)
        else:
            end_dt = datetime(ref_date.year, ref_date.month + 1, 1)
    elif period == 'annual':
        start_dt = datetime(ref_date.year, 1, 1)
        end_dt = datetime(ref_date.year + 1, 1, 1)
    else:
        period = 'daily'
        start_dt = datetime.combine(ref_date, datetime.min.time())
        end_dt = start_dt + timedelta(days=1)

    sales = Sale.query.filter(
        Sale.tenant_id == tenant_id,
        Sale.outlet_id == outlet_id,
        Sale.status == 'completed',
        Sale.completed_at >= start_dt,
        Sale.completed_at < end_dt,
    ).order_by(Sale.completed_at.desc()).all()

    total_sales = Decimal('0')
    total_tax = Decimal('0')
    total_discounts = Decimal('0')
    payment_breakdown = {'cash': Decimal('0'), 'card': Decimal('0'), 'upi': Decimal('0')}
    buckets: dict[str, dict] = {}
    product_stats: dict[str, dict] = {}

    for sale in sales:
        total_sales += to_decimal(sale.grand_total)
        total_tax += to_decimal(sale.tax_total)
        total_discounts += to_decimal(sale.discount_total)
        method = sale.payment_method or 'cash'
        if method == 'split':
            details = sale.get_payment_details()
            for sub in ('cash', 'card', 'upi'):
                payment_breakdown[sub] += to_decimal(details.get(sub, 0))
        else:
            payment_breakdown[method] = payment_breakdown.get(method, Decimal('0')) + to_decimal(sale.grand_total)

        dt = sale.completed_at or start_dt
        if period == 'daily':
            label = dt.strftime('%H:00')
        elif period == 'monthly':
            label = dt.strftime('%d %b')
        else:
            label = dt.strftime('%b %Y')

        if label not in buckets:
            buckets[label] = {'label': label, 'sales': Decimal('0'), 'tax': Decimal('0'), 'count': 0}
        buckets[label]['sales'] += to_decimal(sale.grand_total)
        buckets[label]['tax'] += to_decimal(sale.tax_total)
        buckets[label]['count'] += 1

        for li in sale.line_items:
            p = db.session.get(Product, li.product_id)
            pname = p.name if p else f'Product #{li.product_id}'
            if pname not in product_stats:
                product_stats[pname] = {'name': pname, 'qty': Decimal('0'), 'revenue': Decimal('0')}
            product_stats[pname]['qty'] += to_decimal(li.qty)
            product_stats[pname]['revenue'] += to_decimal(li.line_total)

    series = [
        {
            'label': b['label'],
            'sales': float(round_currency(b['sales'])),
            'tax': float(round_currency(b['tax'])),
            'count': b['count'],
        }
        for b in buckets.values()
    ]
    top_products = sorted(
        [
            {
                'name': ps['name'],
                'qty': float(ps['qty']),
                'revenue': float(round_currency(ps['revenue'])),
            }
            for ps in product_stats.values()
        ],
        key=lambda x: x['revenue'],
        reverse=True,
    )[:6]

    return {
        'period': period,
        'date': ref_date.isoformat(),
        'outlet_id': outlet_id,
        'total_sales': float(round_currency(total_sales)),
        'total_tax': float(round_currency(total_tax)),
        'total_discounts': float(round_currency(total_discounts)),
        'net_revenue': float(round_currency(total_sales - total_tax)),
        'transaction_count': len(sales),
        'sales': _sales_schema.dump(sales),
        'payment_breakdown': {k: float(round_currency(v)) for k, v in payment_breakdown.items()},
        'series': series,
        'top_products': top_products,
    }
