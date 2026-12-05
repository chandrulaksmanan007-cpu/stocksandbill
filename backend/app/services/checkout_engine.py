"""Checkout engine — sale creation, hold/recall, void.

Uses db from extensions but no Flask request/response objects.
"""
from datetime import datetime, timezone
from decimal import Decimal
from app.extensions import db
from app.models.transaction import Sale, SaleLineItem, HoldRecall
from app.models.catalog import Product
from app.models.shift import CashMovement
from app.core.decimal_utils import round_currency, to_decimal
from app.core.exceptions import (
    NotFoundError, InsufficientStockError, ConflictError
)
from app.services.pricing_engine import calculate_line_total
from app.services.inventory_service import adjust_stock, get_stock


def _generate_invoice_number(outlet_id: int) -> str:
    """Generate a unique invoice number for the outlet."""
    from app.packages.retail.services import format_invoice_number
    max_id = db.session.query(db.func.max(Sale.id)).scalar() or 0
    return format_invoice_number(outlet_id, max_id + 1)


def create_sale(tenant_id: int, outlet_id: int, user_id: int,
                shift_id: int | None, cart_items: list, payment: dict,
                idempotency_key: str = None,
                staff_id: int | None = None,
                staff_name: str | None = None) -> Sale:
    """Create a sale — ATOMIC transaction."""
    if idempotency_key:
        existing = Sale.query.filter_by(idempotency_key=idempotency_key).first()
        if existing:
            return existing

    try:
        subtotal = Decimal('0')
        tax_total = Decimal('0')
        discount_total = Decimal('0')
        line_items = []
        products_map = {}

        for item in cart_items:
            product = Product.query.filter_by(
                id=item['product_id'],
                tenant_id=tenant_id,
            ).first()
            if not product:
                raise NotFoundError(f'Product {item["product_id"]} not found')
            products_map[product.id] = product

            qty = to_decimal(item['qty'])
            if product.track_inventory:
                available = get_stock(item['product_id'], outlet_id)
                if available < qty:
                    raise InsufficientStockError(
                        product_name=product.name,
                        available=float(available),
                        requested=float(qty),
                    )

            discount_amt = item.get('discount_amt') or item.get('discount_amount') or 0
            line_result = calculate_line_total(
                product=product,
                qty=qty,
                discount_pct=item.get('discount_pct', 0),
                discount_amt=discount_amt,
            )

            line_item = SaleLineItem(
                tenant_id=tenant_id,
                outlet_id=outlet_id,
                product_id=product.id,
                variant_id=item.get('variant_id'),
                qty=qty,
                unit_price=line_result['unit_price'],
                discount_amount=line_result['discount'],
                tax_amount=line_result['tax_details']['total_tax'],
                cgst=line_result['tax_details']['cgst'],
                sgst=line_result['tax_details']['sgst'],
                igst=line_result['tax_details']['igst'],
                line_total=line_result['line_total'],
                hsn_code=line_result['hsn_code'],
            )
            line_items.append(line_item)

            subtotal += line_result['taxable_amount']
            tax_total += line_result['tax_details']['total_tax']
            discount_total += line_result['discount']

        grand_total = round_currency(subtotal + tax_total)
        now = datetime.now(timezone.utc).replace(tzinfo=None)

        if staff_id and not staff_name:
            from app.models.staff import StaffMember
            staff_obj = StaffMember.query.filter_by(id=staff_id, tenant_id=tenant_id).first()
            if staff_obj:
                staff_name = staff_obj.staff_name

        sale = Sale(
            invoice_number=_generate_invoice_number(outlet_id),
            tenant_id=tenant_id,
            outlet_id=outlet_id,
            user_id=user_id,
            shift_id=shift_id,
            staff_id=staff_id,
            staff_name=staff_name,
            subtotal=round_currency(subtotal),
            tax_total=round_currency(tax_total),
            discount_total=round_currency(discount_total),
            grand_total=grand_total,
            payment_method=payment.get('method', 'cash'),
            status='completed',
            idempotency_key=idempotency_key,
            completed_at=now,
        )
        sale.set_payment_details(payment.get('details', {}))

        db.session.add(sale)
        db.session.flush()

        for li in line_items:
            li.sale_id = sale.id
            db.session.add(li)

        # Deduct inventory
        for item in cart_items:
            product = products_map[item['product_id']]
            if product.track_inventory:
                adjust_stock(
                    product_id=item['product_id'],
                    outlet_id=outlet_id,
                    qty_change=-to_decimal(item['qty']),
                    ref_type='sale',
                    ref_id=sale.id,
                    tenant_id=tenant_id,
                    notes=f'Sale {sale.invoice_number}',
                )

        # Record cash movement if cash or split cash portion
        method = payment.get('method')
        if shift_id:
            if method == 'cash':
                db.session.add(CashMovement(
                    shift_id=shift_id,
                    tenant_id=tenant_id,
                    outlet_id=outlet_id,
                    type='sale',
                    amount=grand_total,
                    reason=f'Sale {sale.invoice_number}',
                ))
            elif method == 'split':
                cash_part = to_decimal(payment.get('details', {}).get('cash', 0))
                if cash_part > Decimal('0'):
                    db.session.add(CashMovement(
                        shift_id=shift_id,
                        tenant_id=tenant_id,
                        outlet_id=outlet_id,
                        type='sale',
                        amount=round_currency(cash_part),
                        reason=f'Split Sale {sale.invoice_number}',
                    ))

        db.session.commit()
        return sale

    except Exception:
        db.session.rollback()
        raise


def hold_sale(tenant_id: int, outlet_id: int, user_id: int,
              cart_items: list, hold_note: str = '') -> Sale:
    """Hold a sale for later recall (does not deduct stock or collect payment)."""
    try:
        subtotal = Decimal('0')
        tax_total = Decimal('0')
        discount_total = Decimal('0')
        line_items = []

        for item in cart_items:
            product = Product.query.filter_by(
                id=item['product_id'],
                tenant_id=tenant_id,
            ).first()
            if not product:
                raise NotFoundError(f'Product {item["product_id"]} not found')

            qty = to_decimal(item['qty'])
            discount_amt = item.get('discount_amt') or item.get('discount_amount') or 0
            line_result = calculate_line_total(
                product=product,
                qty=qty,
                discount_pct=item.get('discount_pct', 0),
                discount_amt=discount_amt,
            )

            line_item = SaleLineItem(
                tenant_id=tenant_id,
                outlet_id=outlet_id,
                product_id=product.id,
                variant_id=item.get('variant_id'),
                qty=qty,
                unit_price=line_result['unit_price'],
                discount_amount=line_result['discount'],
                tax_amount=line_result['tax_details']['total_tax'],
                cgst=line_result['tax_details']['cgst'],
                sgst=line_result['tax_details']['sgst'],
                igst=line_result['tax_details']['igst'],
                line_total=line_result['line_total'],
                hsn_code=line_result['hsn_code'],
            )
            line_items.append(line_item)

            subtotal += line_result['taxable_amount']
            tax_total += line_result['tax_details']['total_tax']
            discount_total += line_result['discount']

        now = datetime.now(timezone.utc).replace(tzinfo=None)
        sale = Sale(
            invoice_number=f'HOLD-{_generate_invoice_number(outlet_id)}',
            tenant_id=tenant_id,
            outlet_id=outlet_id,
            user_id=user_id,
            subtotal=round_currency(subtotal),
            tax_total=round_currency(tax_total),
            discount_total=round_currency(discount_total),
            grand_total=round_currency(subtotal + tax_total),
            payment_method='cash',
            status='held',
            held_at=now,
        )
        sale.set_payment_details({'hold_note': hold_note or ''})

        db.session.add(sale)
        db.session.flush()

        for li in line_items:
            li.sale_id = sale.id
            db.session.add(li)

        hold_recall = HoldRecall(
            sale_id=sale.id,
            tenant_id=tenant_id,
            outlet_id=outlet_id,
            hold_note=hold_note,
        )
        db.session.add(hold_recall)

        db.session.commit()
        return sale

    except Exception:
        db.session.rollback()
        raise


def recall_sale(sale_id: int, tenant_id: int) -> Sale:
    """Recall a held sale back to the POS cart (marks held record as recalled)."""
    sale = Sale.query.filter_by(
        id=sale_id,
        tenant_id=tenant_id,
        status='held',
    ).first()
    if not sale:
        raise NotFoundError('Held sale not found')

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    hold_recall = HoldRecall.query.filter_by(
        sale_id=sale_id,
        tenant_id=tenant_id,
        recalled_at=None,
    ).first()
    if hold_recall:
        hold_recall.recalled_at = now

    sale.status = 'recalled'
    db.session.commit()
    return sale


def void_sale(sale_id: int, tenant_id: int, outlet_id: int) -> Sale:
    """Void a completed sale — restores inventory."""
    sale = Sale.query.filter_by(
        id=sale_id,
        tenant_id=tenant_id,
    ).first()
    if not sale:
        raise NotFoundError('Sale not found')
    if sale.status == 'voided':
        raise ConflictError('Sale is already voided')

    try:
        was_completed = sale.status == 'completed'
        sale.status = 'voided'

        if was_completed:
            for li in sale.line_items:
                product = db.session.get(Product, li.product_id)
                if product and product.track_inventory:
                    adjust_stock(
                        product_id=li.product_id,
                        outlet_id=outlet_id,
                        qty_change=li.qty,
                        ref_type='adjustment',
                        ref_id=sale.id,
                        tenant_id=tenant_id,
                        notes=f'Voided {sale.invoice_number}',
                    )

        db.session.commit()
        return sale

    except Exception:
        db.session.rollback()
        raise
