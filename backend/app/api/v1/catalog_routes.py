"""Catalog routes — CRUD for products, categories, tax slabs."""
from decimal import Decimal
from flask import request, jsonify, g
from flask_jwt_extended import jwt_required

from app.api import api_bp
from app.extensions import db
from app.models.catalog import Product, Category, Variant
from app.models.tax import TaxSlab
from app.schemas.catalog import (
    ProductSchema, ProductCreateSchema, CategorySchema, TaxSlabSchema,
)
from app.core.rbac import role_required
from app.services.inventory_service import adjust_stock

product_schema = ProductSchema()
products_schema = ProductSchema(many=True)
product_create_schema = ProductCreateSchema()
category_schema = CategorySchema()
categories_schema = CategorySchema(many=True)
tax_slab_schema = TaxSlabSchema()
tax_slabs_schema = TaxSlabSchema(many=True)


# ── Products (both /catalog/products and /products) ────────────────────────

@api_bp.route('/catalog/products', methods=['GET'])
@api_bp.route('/products', methods=['GET'])
@jwt_required()
def get_products():
    """List products with optional search."""
    search = request.args.get('search') or request.args.get('q', '')
    barcode = request.args.get('barcode', '')
    category_id = request.args.get('category_id')

    query = Product.query.filter_by(tenant_id=g.tenant_id, is_active=True)
    if search:
        pattern = f'%{search}%'
        query = query.filter(
            (Product.name.ilike(pattern)) |
            (Product.sku.ilike(pattern)) |
            (Product.barcode.ilike(pattern)) |
            (Product.hsn_code.ilike(pattern))
        )
    if barcode:
        query = query.filter_by(barcode=barcode)
    if category_id:
        query = query.filter_by(category_id=int(category_id))

    products = query.order_by(Product.name).all()
    return jsonify({'success': True, 'data': products_schema.dump(products)})


@api_bp.route('/catalog/products/<int:product_id>', methods=['GET'])
@api_bp.route('/products/<int:product_id>', methods=['GET'])
@jwt_required()
def get_product(product_id):
    """Get a single product."""
    product = Product.query.filter_by(id=product_id, tenant_id=g.tenant_id).first()
    if not product:
        return jsonify({'success': False, 'error': 'Product not found'}), 404
    return jsonify({'success': True, 'data': product_schema.dump(product)})


@api_bp.route('/catalog/products/barcode/<string:barcode>', methods=['GET'])
@jwt_required()
def get_product_by_barcode(barcode):
    """Find an active product by exact barcode."""
    product = Product.query.filter_by(
        tenant_id=g.tenant_id,
        barcode=barcode,
        is_active=True,
    ).first()
    if not product:
        variant = Variant.query.filter_by(tenant_id=g.tenant_id, barcode=barcode).first()
        if variant:
            product = Product.query.filter_by(
                id=variant.product_id, tenant_id=g.tenant_id, is_active=True
            ).first()
    if not product:
        return jsonify({'success': False, 'error': 'Product not found for barcode'}), 404
    return jsonify({'success': True, 'data': product_schema.dump(product)})


@api_bp.route('/catalog/products', methods=['POST'])
@api_bp.route('/products', methods=['POST'])
@jwt_required()
@role_required('admin', 'manager')
def create_product():
    """Create a new product."""
    data = request.get_json() or {}
    errors = product_create_schema.validate(data)
    if errors:
        return jsonify({'success': False, 'error': 'Validation failed', 'details': errors}), 400

    parsed = product_create_schema.load(data)
    opening_stock = parsed.pop('opening_stock', None)

    product = Product(tenant_id=g.tenant_id, outlet_id=g.outlet_id or 1, **parsed)
    db.session.add(product)
    db.session.flush()

    if opening_stock and opening_stock > 0:
        adjust_stock(
            product_id=product.id,
            outlet_id=g.outlet_id or 1,
            qty_change=opening_stock,
            ref_type='opening',
            tenant_id=g.tenant_id,
            notes='Initial opening stock',
        )

    db.session.commit()
    return jsonify({'success': True, 'data': product_schema.dump(product)}), 201


@api_bp.route('/catalog/products/<int:product_id>', methods=['PUT'])
@api_bp.route('/products/<int:product_id>', methods=['PUT'])
@jwt_required()
@role_required('admin', 'manager')
def update_product(product_id):
    """Update a product."""
    product = Product.query.filter_by(id=product_id, tenant_id=g.tenant_id).first()
    if not product:
        return jsonify({'success': False, 'error': 'Product not found'}), 404

    data = request.get_json() or {}
    for key in ('name', 'sku', 'barcode', 'hsn_code', 'category_id', 'tax_slab_id',
                'mrp', 'selling_price', 'track_inventory', 'is_active'):
        if key in data:
            val = Decimal(str(data[key])) if key in ('mrp', 'selling_price') and data[key] is not None else data[key]
            setattr(product, key, val)

    db.session.commit()
    return jsonify({'success': True, 'data': product_schema.dump(product)})


@api_bp.route('/catalog/products/<int:product_id>', methods=['DELETE'])
@api_bp.route('/products/<int:product_id>', methods=['DELETE'])
@jwt_required()
@role_required('admin', 'manager')
def delete_product(product_id):
    """Soft-delete a product."""
    product = Product.query.filter_by(id=product_id, tenant_id=g.tenant_id).first()
    if not product:
        return jsonify({'success': False, 'error': 'Product not found'}), 404
    product.is_active = False
    db.session.commit()
    return jsonify({'success': True, 'data': {'message': 'Product deactivated'}})


@api_bp.route('/catalog/products/search', methods=['GET'])
@api_bp.route('/products/search', methods=['GET'])
@jwt_required()
def search_products():
    """Search products by name, SKU, or barcode."""
    q = request.args.get('q') or request.args.get('search', '')
    barcode = request.args.get('barcode', '')

    query = Product.query.filter_by(tenant_id=g.tenant_id, is_active=True)
    if barcode:
        query = query.filter(Product.barcode == barcode)
    elif q:
        pattern = f'%{q}%'
        query = query.filter(
            (Product.name.ilike(pattern)) |
            (Product.sku.ilike(pattern)) |
            (Product.barcode.ilike(pattern))
        )

    products = query.limit(20).all()
    return jsonify({'success': True, 'data': products_schema.dump(products)})


# ── Categories ─────────────────────────────────────────────────────────────

@api_bp.route('/catalog/categories', methods=['GET'])
@api_bp.route('/categories', methods=['GET'])
@jwt_required()
def get_categories():
    """List categories."""
    categories = Category.query.filter_by(tenant_id=g.tenant_id).order_by(Category.name).all()
    return jsonify({'success': True, 'data': categories_schema.dump(categories)})


@api_bp.route('/catalog/categories', methods=['POST'])
@api_bp.route('/categories', methods=['POST'])
@jwt_required()
@role_required('admin', 'manager')
def create_category():
    """Create a category."""
    data = request.get_json() or {}
    errors = category_schema.validate(data)
    if errors:
        return jsonify({'success': False, 'error': 'Validation failed', 'details': errors}), 400

    category = Category(
        name=data['name'],
        parent_id=data.get('parent_id'),
        tenant_id=g.tenant_id,
        outlet_id=g.outlet_id or 1,
    )
    db.session.add(category)
    db.session.commit()
    return jsonify({'success': True, 'data': category_schema.dump(category)}), 201


# ── Tax Slabs ──────────────────────────────────────────────────────────────

@api_bp.route('/catalog/tax-slabs', methods=['GET'])
@api_bp.route('/tax-slabs', methods=['GET'])
@jwt_required()
def get_tax_slabs():
    """List tax slabs."""
    slabs = TaxSlab.query.filter_by(tenant_id=g.tenant_id).all()
    return jsonify({'success': True, 'data': tax_slabs_schema.dump(slabs)})


@api_bp.route('/catalog/tax-slabs', methods=['POST'])
@api_bp.route('/tax-slabs', methods=['POST'])
@jwt_required()
@role_required('admin')
def create_tax_slab():
    """Create a tax slab."""
    data = request.get_json() or {}
    slab = TaxSlab(
        name=data['name'],
        cgst_rate=data.get('cgst_rate', 0),
        sgst_rate=data.get('sgst_rate', 0),
        igst_rate=data.get('igst_rate', 0),
        cess_rate=data.get('cess_rate', 0),
        tenant_id=g.tenant_id,
        outlet_id=g.outlet_id or 1,
    )
    db.session.add(slab)
    db.session.commit()
    return jsonify({'success': True, 'data': tax_slab_schema.dump(slab)}), 201
