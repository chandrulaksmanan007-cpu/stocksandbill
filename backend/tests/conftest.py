"""Pytest fixtures for unit and integration tests."""
import sys
import os
from decimal import Decimal
import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import create_app
from app.extensions import db
from app.models.auth import Tenant, User
from app.models.catalog import Category, Product
from app.models.tax import TaxSlab
from app.core.auth import hash_password
from app.core.idempotency import clear_idempotency_cache
from app.services.inventory_service import adjust_stock


@pytest.fixture
def test_app():
    app = create_app('testing')
    with app.app_context():
        db.create_all()
        clear_idempotency_cache()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def test_db(test_app):
    tenant = Tenant(name='Test Retail Store', industry_type='retail')
    db.session.add(tenant)
    db.session.flush()

    slab_5 = TaxSlab(name='GST 5%', cgst_rate=Decimal('2.5'), sgst_rate=Decimal('2.5'), igst_rate=0, cess_rate=0, tenant_id=tenant.id, outlet_id=1)
    slab_18 = TaxSlab(name='GST 18%', cgst_rate=Decimal('9'), sgst_rate=Decimal('9'), igst_rate=0, cess_rate=0, tenant_id=tenant.id, outlet_id=1)
    db.session.add_all([slab_5, slab_18])
    db.session.flush()

    cat = Category(name='Electronics', tenant_id=tenant.id, outlet_id=1)
    db.session.add(cat)
    db.session.flush()

    prod1 = Product(
        name='USB-C Cable', sku='ELEC-001', barcode='8901234567890',
        hsn_code='85444900', category_id=cat.id, tax_slab_id=slab_18.id,
        mrp=Decimal('499.00'), selling_price=Decimal('100.00'),
        track_inventory=True, is_active=True, tenant_id=tenant.id, outlet_id=1,
    )
    prod2 = Product(
        name='Basmati Rice', sku='GROC-001', barcode='8901234567892',
        hsn_code='10063020', category_id=cat.id, tax_slab_id=slab_5.id,
        mrp=Decimal('450.00'), selling_price=Decimal('200.00'),
        track_inventory=True, is_active=True, tenant_id=tenant.id, outlet_id=1,
    )
    db.session.add_all([prod1, prod2])
    db.session.flush()

    adjust_stock(prod1.id, 1, 20, 'opening', tenant_id=tenant.id, notes='Opening')
    adjust_stock(prod2.id, 1, 50, 'opening', tenant_id=tenant.id, notes='Opening')

    admin = User(
        email='admin@demo.com', full_name='Store Admin',
        password_hash=hash_password('admin123'),
        role='admin', tenant_id=tenant.id, outlet_id=1, is_active=True,
    )
    cashier = User(
        email='cashier@demo.com', full_name='Counter Cashier',
        password_hash=hash_password('cashier123'),
        role='cashier', tenant_id=tenant.id, outlet_id=1, is_active=True,
    )
    db.session.add_all([admin, cashier])
    db.session.commit()

    return {
        'db': db,
        'tenant': tenant,
        'admin': admin,
        'cashier': cashier,
        'slabs': {'5': slab_5, '18': slab_18},
        'products': [prod1, prod2],
    }


@pytest.fixture
def test_client(test_app, test_db):
    return test_app.test_client()


@pytest.fixture
def auth_headers(test_client):
    resp = test_client.post('/api/v1/auth/login', json={
        'email': 'admin@demo.com',
        'password': 'admin123',
    })
    token = resp.get_json()['data']['access_token']
    return {'Authorization': f'Bearer {token}'}
