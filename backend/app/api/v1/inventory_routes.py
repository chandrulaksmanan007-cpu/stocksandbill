"""Inventory routes — stock queries and adjustments."""
from flask import request, jsonify, g
from flask_jwt_extended import jwt_required

from app.api import api_bp
from app.services.inventory_service import (
    get_stock, get_stock_ledger, create_stock_adjustment,
)
from app.core.rbac import role_required


@api_bp.route('/inventory/stock/<int:product_id>', methods=['GET'])
@api_bp.route('/stock/<int:product_id>', methods=['GET'])
@jwt_required()
def get_product_stock(product_id):
    """Get current stock for a product."""
    outlet_id = request.args.get('outlet_id', g.outlet_id or 1, type=int)
    stock = get_stock(product_id, outlet_id)
    return jsonify({
        'success': True,
        'data': {
            'product_id': product_id,
            'outlet_id': outlet_id,
            'current_stock': float(stock),
        }
    })


@api_bp.route('/inventory/stock/adjust', methods=['POST'])
@api_bp.route('/stock/adjust', methods=['POST'])
@jwt_required()
@role_required('admin', 'manager')
def adjust_stock_route():
    """Manually adjust stock."""
    data = request.get_json() or {}
    required = ['product_id', 'qty', 'reason']
    for field in required:
        if field not in data:
            return jsonify({'success': False, 'error': f'Missing field: {field}'}), 400

    outlet_id = data.get('outlet_id') or g.outlet_id or 1
    adjustment = create_stock_adjustment(
        product_id=int(data['product_id']),
        outlet_id=int(outlet_id),
        qty=data['qty'],
        reason=data['reason'],
        adjusted_by=g.user_id,
        tenant_id=g.tenant_id,
        variant_id=data.get('variant_id'),
    )
    new_balance = get_stock(adjustment.product_id, outlet_id)

    return jsonify({
        'success': True,
        'data': {
            'id': adjustment.id,
            'product_id': adjustment.product_id,
            'qty': float(adjustment.qty),
            'reason': adjustment.reason,
            'new_balance': float(new_balance),
        }
    }), 201


@api_bp.route('/inventory/stock-ledger/<int:product_id>', methods=['GET'])
@api_bp.route('/stock-ledger/<int:product_id>', methods=['GET'])
@jwt_required()
def get_stock_ledger_route(product_id):
    """Get stock ledger entries for a product."""
    outlet_id = request.args.get('outlet_id', g.outlet_id or 1, type=int)
    entries = get_stock_ledger(product_id, outlet_id, g.tenant_id)

    ledger_data = [{
        'id': e.id,
        'product_id': e.product_id,
        'variant_id': e.variant_id,
        'outlet_id': e.outlet_id,
        'qty_change': float(e.qty_change),
        'running_balance': float(e.running_balance),
        'reference_type': e.reference_type,
        'reference_id': e.reference_id,
        'notes': e.notes,
        'created_at': e.created_at.isoformat() if e.created_at else None,
    } for e in entries]

    return jsonify({'success': True, 'data': ledger_data})
