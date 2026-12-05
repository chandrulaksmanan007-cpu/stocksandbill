"""Warehouse routes — CRUD for warehouse_entries (what, where, whom, when, current_stock)."""
from datetime import datetime, timezone
from decimal import Decimal
from flask import request, jsonify, g
from flask_jwt_extended import jwt_required

from app.api import api_bp
from app.extensions import db
from app.models.warehouse import WarehouseEntry
from app.core.rbac import role_required


def _serialize_entry(w: WarehouseEntry) -> dict:
    return {
        'id': w.id,
        'what': w.what,
        'where': w.where,
        'whom': w.whom,
        'when': w.when.isoformat() if w.when else None,
        'current_stock': float(w.current_stock),
        'product_id': w.product_id,
        'notes': w.notes or '',
        'tenant_id': w.tenant_id,
    }


@api_bp.route('/warehouse', methods=['GET'])
@jwt_required()
@role_required('admin')
def list_warehouse():
    """List warehouse entries for the current store (admin only)."""
    search = (request.args.get('search') or '').strip()
    query = WarehouseEntry.query.filter_by(tenant_id=g.tenant_id)
    if search:
        pat = f'%{search}%'
        query = query.filter(
            (WarehouseEntry.what.ilike(pat)) |
            (WarehouseEntry.where.ilike(pat)) |
            (WarehouseEntry.whom.ilike(pat))
        )
    entries = query.order_by(WarehouseEntry.when.desc(), WarehouseEntry.id.desc()).all()
    return jsonify({'success': True, 'data': [_serialize_entry(w) for w in entries]})


@api_bp.route('/warehouse', methods=['POST'])
@jwt_required()
@role_required('admin')
def create_warehouse_entry():
    """Create a warehouse entry (admin only)."""
    data = request.get_json() or {}
    what = (data.get('what') or '').strip()
    where = (data.get('where') or '').strip()
    whom = (data.get('whom') or '').strip()

    if not what or not where or not whom:
        return jsonify({
            'success': False,
            'error': 'what, where, and whom are required',
        }), 400

    when_val = datetime.now(timezone.utc).replace(tzinfo=None)
    if data.get('when'):
        try:
            when_val = datetime.fromisoformat(str(data['when']).replace('Z', ''))
        except ValueError:
            pass

    entry = WarehouseEntry(
        what=what,
        where=where,
        whom=whom,
        when=when_val,
        current_stock=Decimal(str(data.get('current_stock', 0))),
        product_id=data.get('product_id'),
        notes=data.get('notes', ''),
        tenant_id=g.tenant_id,
        outlet_id=g.outlet_id or 1,
    )
    db.session.add(entry)
    db.session.commit()
    return jsonify({'success': True, 'data': _serialize_entry(entry)}), 201


@api_bp.route('/warehouse/<int:entry_id>', methods=['PUT'])
@jwt_required()
@role_required('admin')
def update_warehouse_entry(entry_id: int):
    """Update a warehouse entry (admin only)."""
    entry = WarehouseEntry.query.filter_by(id=entry_id, tenant_id=g.tenant_id).first()
    if not entry:
        return jsonify({'success': False, 'error': 'Warehouse entry not found'}), 404

    data = request.get_json() or {}
    for key in ('what', 'where', 'whom', 'notes', 'product_id'):
        if key in data:
            setattr(entry, key, data[key])
    if 'current_stock' in data:
        entry.current_stock = Decimal(str(data['current_stock']))
    if 'when' in data and data['when']:
        try:
            entry.when = datetime.fromisoformat(str(data['when']).replace('Z', ''))
        except ValueError:
            pass

    db.session.commit()
    return jsonify({'success': True, 'data': _serialize_entry(entry)})


@api_bp.route('/warehouse/<int:entry_id>', methods=['DELETE'])
@jwt_required()
@role_required('admin')
def delete_warehouse_entry(entry_id: int):
    """Delete a warehouse entry (admin only)."""
    entry = WarehouseEntry.query.filter_by(id=entry_id, tenant_id=g.tenant_id).first()
    if not entry:
        return jsonify({'success': False, 'error': 'Warehouse entry not found'}), 404

    db.session.delete(entry)
    db.session.commit()
    return jsonify({'success': True, 'data': {'message': 'Warehouse entry deleted'}})
