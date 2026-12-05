"""Unit tests for checkout engine — create, hold, recall, void, stock check."""
from decimal import Decimal
import pytest
from app.services.checkout_engine import create_sale, hold_sale, recall_sale, void_sale
from app.services.inventory_service import get_stock
from app.core.exceptions import InsufficientStockError


def test_create_sale_and_deduct_stock(test_db):
    tenant = test_db['tenant']
    admin = test_db['admin']
    prod = test_db['products'][0]  # stock = 20, price = 100, GST 18%

    sale = create_sale(
        tenant_id=tenant.id,
        outlet_id=1,
        user_id=admin.id,
        shift_id=None,
        cart_items=[{'product_id': prod.id, 'qty': 3}],
        payment={'method': 'cash', 'details': {'tendered': 500}},
    )

    assert sale.status == 'completed'
    assert sale.subtotal == Decimal('300.00')
    assert sale.tax_total == Decimal('54.00')
    assert sale.grand_total == Decimal('354.00')
    assert get_stock(prod.id, 1) == Decimal('17.00')


def test_insufficient_stock_raises(test_db):
    tenant = test_db['tenant']
    admin = test_db['admin']
    prod = test_db['products'][0]  # stock = 20

    with pytest.raises(InsufficientStockError):
        create_sale(
            tenant_id=tenant.id,
            outlet_id=1,
            user_id=admin.id,
            shift_id=None,
            cart_items=[{'product_id': prod.id, 'qty': 999}],
            payment={'method': 'cash'},
        )
    assert get_stock(prod.id, 1) == Decimal('20.00')


def test_hold_recall_and_void(test_db):
    tenant = test_db['tenant']
    admin = test_db['admin']
    prod = test_db['products'][0]

    held = hold_sale(
        tenant_id=tenant.id,
        outlet_id=1,
        user_id=admin.id,
        cart_items=[{'product_id': prod.id, 'qty': 2}],
        hold_note='Customer getting wallet',
    )
    assert held.status == 'held'
    assert get_stock(prod.id, 1) == Decimal('20.00')

    recalled = recall_sale(held.id, tenant.id)
    assert recalled.status == 'recalled'

    sale = create_sale(
        tenant_id=tenant.id,
        outlet_id=1,
        user_id=admin.id,
        shift_id=None,
        cart_items=[{'product_id': prod.id, 'qty': 2}],
        payment={'method': 'upi'},
    )
    assert get_stock(prod.id, 1) == Decimal('18.00')

    voided = void_sale(sale.id, tenant.id, 1)
    assert voided.status == 'voided'
    assert get_stock(prod.id, 1) == Decimal('20.00')
