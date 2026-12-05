"""Shift routes — open/close shifts, cash movements, shift history."""
from flask import request, jsonify, g
from flask_jwt_extended import jwt_required

from app.api import api_bp
from app.schemas.shift import ShiftOpenSchema, ShiftCloseSchema, CashMovementSchema, ShiftSchema
from app.services.shift_service import (
    open_shift, close_shift, add_cash_movement, get_active_shift, get_shift, list_shifts,
)

shift_open_schema = ShiftOpenSchema()
shift_close_schema = ShiftCloseSchema()
cash_movement_schema = CashMovementSchema()
shift_schema = ShiftSchema()
shifts_schema = ShiftSchema(many=True)


@api_bp.route('/shifts', methods=['GET'])
@jwt_required()
def list_shifts_route():
    """List recent shifts."""
    shifts = list_shifts(g.tenant_id, g.outlet_id or 1)
    return jsonify({'success': True, 'data': shifts_schema.dump(shifts)})


@api_bp.route('/shifts/open', methods=['POST'])
@jwt_required()
def open_shift_route():
    """Open a new cash register shift."""
    data = request.get_json() or {}
    errors = shift_open_schema.validate(data)
    if errors:
        return jsonify({'success': False, 'error': 'Validation failed', 'details': errors}), 400

    parsed = shift_open_schema.load(data)
    shift = open_shift(
        user_id=g.user_id,
        outlet_id=g.outlet_id or 1,
        opening_balance=parsed['opening_balance'],
        tenant_id=g.tenant_id,
        notes=parsed.get('notes'),
    )

    return jsonify({'success': True, 'data': shift_schema.dump(shift)}), 201


@api_bp.route('/shifts/<int:shift_id>/close', methods=['POST'])
@jwt_required()
def close_shift_route(shift_id):
    """Close a shift and calculate variance."""
    data = request.get_json() or {}
    errors = shift_close_schema.validate(data)
    if errors:
        return jsonify({'success': False, 'error': 'Validation failed', 'details': errors}), 400

    parsed = shift_close_schema.load(data)
    shift = close_shift(
        shift_id=shift_id,
        closing_balance=parsed['closing_balance'],
        tenant_id=g.tenant_id,
        notes=parsed.get('notes'),
    )

    return jsonify({'success': True, 'data': shift_schema.dump(shift)})


@api_bp.route('/shifts/<int:shift_id>/cash-movements', methods=['POST'])
@api_bp.route('/shifts/<int:shift_id>/cash-movement', methods=['POST'])
@jwt_required()
def add_cash_movement_route(shift_id):
    """Add a cash in/out movement."""
    data = request.get_json() or {}
    errors = cash_movement_schema.validate(data)
    if errors:
        return jsonify({'success': False, 'error': 'Validation failed', 'details': errors}), 400

    parsed = cash_movement_schema.load(data)
    movement = add_cash_movement(
        shift_id=shift_id,
        movement_type=parsed['type'],
        amount=parsed['amount'],
        reason=parsed['reason'],
        tenant_id=g.tenant_id,
        outlet_id=g.outlet_id or 1,
    )

    return jsonify({
        'success': True,
        'data': {
            'id': movement.id,
            'shift_id': movement.shift_id,
            'type': movement.type,
            'amount': float(movement.amount),
            'reason': movement.reason,
            'created_at': movement.created_at.isoformat() if movement.created_at else None,
        }
    }), 201


@api_bp.route('/shifts/active', methods=['GET'])
@jwt_required()
def get_active_shift_route():
    """Get the currently active shift."""
    shift = get_active_shift(
        user_id=g.user_id,
        outlet_id=g.outlet_id or 1,
        tenant_id=g.tenant_id,
    )
    if not shift:
        return jsonify({'success': True, 'data': None})

    return jsonify({'success': True, 'data': shift_schema.dump(shift)})


@api_bp.route('/shifts/<int:shift_id>', methods=['GET'])
@jwt_required()
def get_shift_route(shift_id):
    """Get shift details."""
    shift = get_shift(shift_id, g.tenant_id)
    return jsonify({'success': True, 'data': shift_schema.dump(shift)})
