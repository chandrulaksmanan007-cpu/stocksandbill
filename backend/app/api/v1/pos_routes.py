"""POS routes — checkout, hold, recall, void."""
from flask import request, jsonify, g
from flask_jwt_extended import jwt_required

from app.api import api_bp
from app.schemas.transaction import SaleCreateSchema, SaleSchema, HoldSchema
from app.services.checkout_engine import create_sale, hold_sale, recall_sale, void_sale
from app.models.transaction import Sale

sale_schema = SaleSchema()
sales_schema = SaleSchema(many=True)
sale_create_schema = SaleCreateSchema()
hold_schema = HoldSchema()


@api_bp.route('/pos/checkout', methods=['POST'])
@api_bp.route('/checkout', methods=['POST'])
@jwt_required()
def checkout():
    """Process a sale — ATOMIC, idempotent."""
    data = request.get_json() or {}
    errors = sale_create_schema.validate(data)
    if errors:
        return jsonify({'success': False, 'error': 'Validation failed', 'details': errors}), 400

    parsed = sale_create_schema.load(data)
    idempotency_key = request.headers.get('X-Idempotency-Key') or parsed.get('idempotency_key')

    sale = create_sale(
        tenant_id=g.tenant_id,
        outlet_id=g.outlet_id or 1,
        user_id=g.user_id,
        shift_id=parsed.get('shift_id'),
        cart_items=parsed['line_items'],
        payment={
            'method': parsed['payment_method'],
            'details': parsed.get('payment_details', {}),
        },
        idempotency_key=idempotency_key,
        staff_id=parsed.get('staff_id'),
        staff_name=parsed.get('staff_name'),
    )

    return jsonify({'success': True, 'data': sale_schema.dump(sale)}), 201


@api_bp.route('/pos/hold', methods=['POST'])
@api_bp.route('/hold', methods=['POST'])
@jwt_required()
def hold():
    """Hold a sale for later recall."""
    data = request.get_json() or {}
    errors = hold_schema.validate(data)
    if errors:
        return jsonify({'success': False, 'error': 'Validation failed', 'details': errors}), 400

    parsed = hold_schema.load(data)
    sale = hold_sale(
        tenant_id=g.tenant_id,
        outlet_id=g.outlet_id or 1,
        user_id=g.user_id,
        cart_items=parsed['line_items'],
        hold_note=parsed.get('hold_note', ''),
    )

    return jsonify({'success': True, 'data': sale_schema.dump(sale)}), 201


@api_bp.route('/pos/recall/<int:sale_id>', methods=['POST'])
@api_bp.route('/recall/<int:sale_id>', methods=['POST'])
@jwt_required()
def recall(sale_id):
    """Recall a held sale."""
    sale = recall_sale(sale_id=sale_id, tenant_id=g.tenant_id)
    return jsonify({'success': True, 'data': sale_schema.dump(sale)})


@api_bp.route('/pos/void/<int:sale_id>', methods=['POST'])
@api_bp.route('/void/<int:sale_id>', methods=['POST'])
@jwt_required()
def void(sale_id):
    """Void a sale."""
    sale = void_sale(
        sale_id=sale_id,
        tenant_id=g.tenant_id,
        outlet_id=g.outlet_id or 1,
    )
    return jsonify({'success': True, 'data': sale_schema.dump(sale)})


@api_bp.route('/pos/held', methods=['GET'])
@api_bp.route('/held-sales', methods=['GET'])
@jwt_required()
def get_held_sales():
    """Get all held sales for the outlet."""
    sales = Sale.query.filter_by(
        tenant_id=g.tenant_id,
        outlet_id=g.outlet_id or 1,
        status='held',
    ).order_by(Sale.held_at.desc()).all()

    return jsonify({'success': True, 'data': sales_schema.dump(sales)})


@api_bp.route('/pos/sales', methods=['GET'])
@jwt_required()
def get_recent_sales():
    """Get recent completed/voided sales."""
    sales = Sale.query.filter(
        Sale.tenant_id == g.tenant_id,
        Sale.outlet_id == (g.outlet_id or 1),
        Sale.status.in_(['completed', 'voided']),
    ).order_by(Sale.id.desc()).limit(50).all()
    return jsonify({'success': True, 'data': sales_schema.dump(sales)})
