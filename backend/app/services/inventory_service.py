"""Inventory service — stock management with append-only ledger.

Uses db from extensions but no Flask request/response objects.
"""
from decimal import Decimal
from app.extensions import db
from app.models.inventory import StockLedgerEntry, StockAdjustment
from app.models.catalog import Product
from app.core.decimal_utils import round_currency, to_decimal
from app.core.exceptions import NotFoundError


def get_stock(product_id: int, outlet_id: int) -> Decimal:
    """Get current stock level for a product at an outlet."""
    latest_entry = StockLedgerEntry.query.filter_by(
        product_id=product_id,
        outlet_id=outlet_id,
    ).order_by(StockLedgerEntry.id.desc()).first()

    if latest_entry:
        return to_decimal(latest_entry.running_balance)
    return Decimal('0')


def adjust_stock(product_id: int, outlet_id: int, qty_change,
                 ref_type: str, ref_id: int = None,
                 tenant_id: int = None, notes: str = None) -> StockLedgerEntry:
    """Create a stock ledger entry with computed running balance.

    APPEND-ONLY: Never update or delete ledger entries.
    """
    qty_change = to_decimal(qty_change)
    current_balance = get_stock(product_id, outlet_id)
    new_balance = round_currency(current_balance + qty_change)

    entry = StockLedgerEntry(
        product_id=product_id,
        outlet_id=outlet_id,
        tenant_id=tenant_id or 0,
        qty_change=qty_change,
        running_balance=new_balance,
        reference_type=ref_type,
        reference_id=ref_id,
        notes=notes,
    )
    db.session.add(entry)
    return entry


def bulk_stock_update(items: list, tenant_id: int) -> list[StockLedgerEntry]:
    """Bulk update stock for multiple products."""
    entries = []
    for item in items:
        entry = adjust_stock(
            product_id=item['product_id'],
            outlet_id=item['outlet_id'],
            qty_change=item['qty_change'],
            ref_type=item.get('ref_type', 'adjustment'),
            ref_id=item.get('ref_id'),
            tenant_id=tenant_id,
            notes=item.get('notes'),
        )
        entries.append(entry)

    db.session.commit()
    return entries


def get_stock_ledger(product_id: int, outlet_id: int = None,
                     tenant_id: int = None) -> list:
    """Get the stock ledger for a product."""
    query = StockLedgerEntry.query.filter_by(product_id=product_id)
    if outlet_id:
        query = query.filter_by(outlet_id=outlet_id)
    if tenant_id:
        query = query.filter_by(tenant_id=tenant_id)
    return query.order_by(StockLedgerEntry.id.desc()).all()


def create_stock_adjustment(product_id: int, outlet_id: int, qty,
                            reason: str, adjusted_by: int,
                            tenant_id: int, variant_id: int = None) -> StockAdjustment:
    """Create a manual stock adjustment."""
    product = Product.query.filter_by(id=product_id, tenant_id=tenant_id).first()
    if not product:
        raise NotFoundError(f'Product {product_id} not found')

    qty = to_decimal(qty)

    adjustment = StockAdjustment(
        product_id=product_id,
        variant_id=variant_id,
        outlet_id=outlet_id,
        tenant_id=tenant_id,
        qty=qty,
        reason=reason,
        adjusted_by=adjusted_by,
    )
    db.session.add(adjustment)
    db.session.flush()

    adjust_stock(
        product_id=product_id,
        outlet_id=outlet_id,
        qty_change=qty,
        ref_type='adjustment',
        ref_id=adjustment.id,
        tenant_id=tenant_id,
        notes=f'Manual adjustment: {reason}',
    )

    db.session.commit()
    return adjustment
