"""Seed helper & CLI script — populates the database with rich demo data if empty."""
import sys
import os
from decimal import Decimal

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.extensions import db
from app.models.auth import Tenant, User
from app.models.catalog import Category, Product
from app.models.tax import TaxSlab
from app.models.staff import StaffMember
from app.models.warehouse import WarehouseEntry
from app.core.auth import hash_password
from app.services.inventory_service import adjust_stock
from app.services.checkout_engine import create_sale


def ensure_demo_seeded() -> bool:
    """Seed demo retail data if database has no tenants yet. Safe to call repeatedly."""
    if Tenant.query.first():
        return False

    tenant = Tenant(name='Demo Retail Store', industry_type='retail')
    tenant.set_config({
        'gstin': '29ABCDE1234F1Z5',
        'address': '123 MG Road, Bengaluru, Karnataka 560001',
        'phone': '+91 9876543210',
        'currency': 'INR',
        'language': 'en',
        'features': [
            'pos_checkout', 'barcode_scan', 'inventory_basic',
            'gst_tax', 'hold_recall', 'shift_management', 'daily_reports', 'mrp_pricing',
        ],
    })
    db.session.add(tenant)
    db.session.flush()

    tax_slabs = [
        TaxSlab(name='GST 0% (Exempt)', cgst_rate=0, sgst_rate=0, igst_rate=0, cess_rate=0, tenant_id=tenant.id, outlet_id=1),
        TaxSlab(name='GST 5%', cgst_rate=Decimal('2.5'), sgst_rate=Decimal('2.5'), igst_rate=0, cess_rate=0, tenant_id=tenant.id, outlet_id=1),
        TaxSlab(name='GST 12%', cgst_rate=Decimal('6'), sgst_rate=Decimal('6'), igst_rate=0, cess_rate=0, tenant_id=tenant.id, outlet_id=1),
        TaxSlab(name='GST 18%', cgst_rate=Decimal('9'), sgst_rate=Decimal('9'), igst_rate=0, cess_rate=0, tenant_id=tenant.id, outlet_id=1),
        TaxSlab(name='GST 28%', cgst_rate=Decimal('14'), sgst_rate=Decimal('14'), igst_rate=0, cess_rate=0, tenant_id=tenant.id, outlet_id=1),
    ]
    db.session.add_all(tax_slabs)
    db.session.flush()
    slab_map = {s.name: s for s in tax_slabs}

    categories = [
        Category(name='Electronics', tenant_id=tenant.id, outlet_id=1),
        Category(name='Groceries', tenant_id=tenant.id, outlet_id=1),
        Category(name='Clothing', tenant_id=tenant.id, outlet_id=1),
        Category(name='Stationery', tenant_id=tenant.id, outlet_id=1),
        Category(name='Beverages', tenant_id=tenant.id, outlet_id=1),
    ]
    db.session.add_all(categories)
    db.session.flush()

    products = [
        Product(
            name='USB-C Fast Cable', sku='ELEC-001', barcode='8901234567890',
            hsn_code='85444900', category_id=categories[0].id,
            tax_slab_id=slab_map['GST 18%'].id,
            mrp=Decimal('499.00'), selling_price=Decimal('399.00'),
            track_inventory=True, is_active=True, tenant_id=tenant.id, outlet_id=1,
        ),
        Product(
            name='Wireless Mouse', sku='ELEC-002', barcode='8901234567891',
            hsn_code='84716060', category_id=categories[0].id,
            tax_slab_id=slab_map['GST 18%'].id,
            mrp=Decimal('999.00'), selling_price=Decimal('799.00'),
            track_inventory=True, is_active=True, tenant_id=tenant.id, outlet_id=1,
        ),
        Product(
            name='Bluetooth Earbuds', sku='ELEC-003', barcode='8901234567898',
            hsn_code='85183000', category_id=categories[0].id,
            tax_slab_id=slab_map['GST 18%'].id,
            mrp=Decimal('1999.00'), selling_price=Decimal('1499.00'),
            track_inventory=True, is_active=True, tenant_id=tenant.id, outlet_id=1,
        ),
        Product(
            name='Basmati Rice (5kg)', sku='GROC-001', barcode='8901234567892',
            hsn_code='10063020', category_id=categories[1].id,
            tax_slab_id=slab_map['GST 5%'].id,
            mrp=Decimal('450.00'), selling_price=Decimal('420.00'),
            track_inventory=True, is_active=True, tenant_id=tenant.id, outlet_id=1,
        ),
        Product(
            name='Cold-Pressed Olive Oil (1L)', sku='GROC-002', barcode='8901234567893',
            hsn_code='15099090', category_id=categories[1].id,
            tax_slab_id=slab_map['GST 5%'].id,
            mrp=Decimal('650.00'), selling_price=Decimal('599.00'),
            track_inventory=True, is_active=True, tenant_id=tenant.id, outlet_id=1,
        ),
        Product(
            name='Organic Darjeeling Tea (250g)', sku='GROC-003', barcode='8901234567897',
            hsn_code='09023020', category_id=categories[1].id,
            tax_slab_id=slab_map['GST 5%'].id,
            mrp=Decimal('320.00'), selling_price=Decimal('280.00'),
            track_inventory=True, is_active=True, tenant_id=tenant.id, outlet_id=1,
        ),
        Product(
            name='Toor Dal (1kg)', sku='GROC-004', barcode='8901234567899',
            hsn_code='07139010', category_id=categories[1].id,
            tax_slab_id=slab_map['GST 0% (Exempt)'].id,
            mrp=Decimal('180.00'), selling_price=Decimal('165.00'),
            track_inventory=True, is_active=True, tenant_id=tenant.id, outlet_id=1,
        ),
        Product(
            name='Cotton Crew T-Shirt', sku='CLTH-001', barcode='8901234567894',
            hsn_code='61091000', category_id=categories[2].id,
            tax_slab_id=slab_map['GST 12%'].id,
            mrp=Decimal('799.00'), selling_price=Decimal('599.00'),
            track_inventory=True, is_active=True, tenant_id=tenant.id, outlet_id=1,
        ),
        Product(
            name='A4 Notebook (200 pages)', sku='STAT-001', barcode='8901234567895',
            hsn_code='48201000', category_id=categories[3].id,
            tax_slab_id=slab_map['GST 12%'].id,
            mrp=Decimal('120.00'), selling_price=Decimal('99.00'),
            track_inventory=True, is_active=True, tenant_id=tenant.id, outlet_id=1,
        ),
        Product(
            name='Ballpoint Pen (Pack of 10)', sku='STAT-002', barcode='8901234567896',
            hsn_code='96081000', category_id=categories[3].id,
            tax_slab_id=slab_map['GST 18%'].id,
            mrp=Decimal('150.00'), selling_price=Decimal('130.00'),
            track_inventory=True, is_active=True, tenant_id=tenant.id, outlet_id=1,
        ),
        Product(
            name='Masala Chai Premix (500g)', sku='BEV-001', barcode='8901234567900',
            hsn_code='21012010', category_id=categories[4].id,
            tax_slab_id=slab_map['GST 12%'].id,
            mrp=Decimal('299.00'), selling_price=Decimal('250.00'),
            track_inventory=True, is_active=True, tenant_id=tenant.id, outlet_id=1,
        ),
        Product(
            name='Sparkling Lemon Drink (6-Pack)', sku='BEV-002', barcode='8901234567901',
            hsn_code='22021010', category_id=categories[4].id,
            tax_slab_id=slab_map['GST 28%'].id,
            mrp=Decimal('240.00'), selling_price=Decimal('210.00'),
            track_inventory=True, is_active=True, tenant_id=tenant.id, outlet_id=1,
        ),
    ]
    db.session.add_all(products)
    db.session.flush()

    stock_levels = [50, 30, 25, 100, 40, 60, 85, 75, 200, 150, 45, 90]
    for product, stock in zip(products, stock_levels):
        adjust_stock(
            product_id=product.id,
            outlet_id=1,
            qty_change=stock,
            ref_type='opening',
            tenant_id=tenant.id,
            notes='Opening stock',
        )

    admin = User(
        email='admin@demo.com',
        full_name='Store Admin',
        password_hash=hash_password('admin123'),
        role='admin',
        tenant_id=tenant.id,
        outlet_id=1,
        is_active=True,
    )
    cashier = User(
        email='cashier@demo.com',
        full_name='Counter Cashier',
        password_hash=hash_password('cashier123'),
        role='cashier',
        tenant_id=tenant.id,
        outlet_id=1,
        is_active=True,
    )
    db.session.add_all([admin, cashier])
    db.session.flush()

    staff_samples = [
        StaffMember(staff_name='Arjun Kumar', id_number='STF-001', phone_number='+91 9876500001', role='cashier', is_active=True, tenant_id=tenant.id, outlet_id=1),
        StaffMember(staff_name='Priya Nair', id_number='STF-002', phone_number='+91 9876500002', role='cashier', is_active=True, tenant_id=tenant.id, outlet_id=1),
        StaffMember(staff_name='Karthik Subramanian', id_number='STF-003', phone_number='+91 9876500003', role='manager', is_active=True, tenant_id=tenant.id, outlet_id=1),
        StaffMember(staff_name='Divya Sharma', id_number='STF-004', phone_number='+91 9876500004', role='cashier', is_active=True, tenant_id=tenant.id, outlet_id=1),
        StaffMember(staff_name='Mohammed Irfan', id_number='STF-005', phone_number='+91 9876500005', role='cashier', is_active=True, tenant_id=tenant.id, outlet_id=1),
    ]
    db.session.add_all(staff_samples)

    warehouse_samples = [
        WarehouseEntry(what='USB-C Fast Cable (Master Carton)', where='Rack A-1, Main Godown', whom='TechSource Distributors', current_stock=Decimal('120'), product_id=products[0].id, notes='Primary bulk stock', tenant_id=tenant.id, outlet_id=1),
        WarehouseEntry(what='Basmati Rice (5kg Sacks)', where='Bay B-3, Dry Storage', whom='AgroFresh Traders', current_stock=Decimal('80'), product_id=products[3].id, notes='Pallet 2', tenant_id=tenant.id, outlet_id=1),
        WarehouseEntry(what='Cotton Crew T-Shirts (Assorted)', where='Shelf C-2, Apparel Zone', whom='Tirupur Knitwear Co.', current_stock=Decimal('150'), product_id=products[7].id, notes='Summer batch', tenant_id=tenant.id, outlet_id=1),
        WarehouseEntry(what='Bluetooth Earbuds (Sealed Box)', where='Locker D-1, High Value', whom='AudioTech India', current_stock=Decimal('40'), product_id=products[2].id, notes='Serialized lot', tenant_id=tenant.id, outlet_id=1),
    ]
    db.session.add_all(warehouse_samples)
    db.session.commit()

    # Seed sample completed sales so reports & visual charts show data immediately
    create_sale(
        tenant_id=tenant.id, outlet_id=1, user_id=admin.id, shift_id=None,
        cart_items=[{'product_id': products[0].id, 'qty': 2}, {'product_id': products[8].id, 'qty': 3}],
        payment={'method': 'upi', 'details': {'reference': 'UPI-DEMO-01'}},
        staff_id=staff_samples[0].id, staff_name=staff_samples[0].staff_name,
    )
    create_sale(
        tenant_id=tenant.id, outlet_id=1, user_id=admin.id, shift_id=None,
        cart_items=[{'product_id': products[3].id, 'qty': 1}, {'product_id': products[4].id, 'qty': 1}],
        payment={'method': 'cash', 'details': {'tendered': 1200}},
        staff_id=staff_samples[1].id, staff_name=staff_samples[1].staff_name,
    )
    create_sale(
        tenant_id=tenant.id, outlet_id=1, user_id=admin.id, shift_id=None,
        cart_items=[{'product_id': products[2].id, 'qty': 1}],
        payment={'method': 'card', 'details': {'reference': 'CARD-DEMO-03'}},
        staff_id=staff_samples[2].id, staff_name=staff_samples[2].staff_name,
    )

    return True


def seed():
    from app import create_app
    app = create_app('development')
    with app.app_context():
        created = ensure_demo_seeded()
        if created:
            print("Seed complete! Login: admin@demo.com / admin123 or cashier@demo.com / cashier123")
        else:
            print("Database already seeded.")


if __name__ == '__main__':
    seed()
