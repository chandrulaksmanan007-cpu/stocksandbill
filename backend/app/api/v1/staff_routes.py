"""Staff routes — CRUD for staff_members (staff_name, id_number, phone_number)."""
from flask import request, jsonify, g
from flask_jwt_extended import jwt_required

from app.api import api_bp
from app.extensions import db
from app.models.staff import StaffMember
from app.core.rbac import role_required


def _serialize_staff(s: StaffMember) -> dict:
    return {
        'id': s.id,
        'staff_name': s.staff_name,
        'id_number': s.id_number,
        'phone_number': s.phone_number,
        'role': s.role,
        'is_active': s.is_active,
        'tenant_id': s.tenant_id,
        'created_at': s.created_at.isoformat() if s.created_at else None,
    }


@api_bp.route('/staff', methods=['GET'])
@jwt_required()
def list_staff():
    """List active staff members (available to all authenticated users for POS billing)."""
    include_inactive = request.args.get('all') == '1'
    query = StaffMember.query.filter_by(tenant_id=g.tenant_id)
    if not include_inactive:
        query = query.filter_by(is_active=True)
    staff_list = query.order_by(StaffMember.staff_name.asc()).all()
    return jsonify({'success': True, 'data': [_serialize_staff(s) for s in staff_list]})


@api_bp.route('/staff', methods=['POST'])
@jwt_required()
@role_required('admin')
def create_staff():
    """Create a new staff member (admin only)."""
    data = request.get_json() or {}
    staff_name = (data.get('staff_name') or '').strip()
    id_number = (data.get('id_number') or '').strip()
    phone_number = (data.get('phone_number') or '').strip()

    if not staff_name or not id_number or not phone_number:
        return jsonify({
            'success': False,
            'error': 'staff_name, id_number, and phone_number are required',
        }), 400

    existing = StaffMember.query.filter_by(id_number=id_number, tenant_id=g.tenant_id).first()
    if existing:
        return jsonify({'success': False, 'error': f'Staff ID {id_number} already exists'}), 409

    staff = StaffMember(
        staff_name=staff_name,
        id_number=id_number,
        phone_number=phone_number,
        role=data.get('role', 'cashier'),
        is_active=True,
        tenant_id=g.tenant_id,
        outlet_id=g.outlet_id or 1,
    )
    db.session.add(staff)
    db.session.commit()
    return jsonify({'success': True, 'data': _serialize_staff(staff)}), 201


@api_bp.route('/staff/<int:staff_id>', methods=['PUT'])
@jwt_required()
@role_required('admin')
def update_staff(staff_id: int):
    """Update a staff member (admin only)."""
    staff = StaffMember.query.filter_by(id=staff_id, tenant_id=g.tenant_id).first()
    if not staff:
        return jsonify({'success': False, 'error': 'Staff member not found'}), 404

    data = request.get_json() or {}
    for key in ('staff_name', 'id_number', 'phone_number', 'role', 'is_active'):
        if key in data:
            setattr(staff, key, data[key])

    db.session.commit()
    return jsonify({'success': True, 'data': _serialize_staff(staff)})


@api_bp.route('/staff/<int:staff_id>', methods=['DELETE'])
@jwt_required()
@role_required('admin')
def delete_staff(staff_id: int):
    """Deactivate a staff member (admin only)."""
    staff = StaffMember.query.filter_by(id=staff_id, tenant_id=g.tenant_id).first()
    if not staff:
        return jsonify({'success': False, 'error': 'Staff member not found'}), 404

    staff.is_active = False
    db.session.commit()
    return jsonify({'success': True, 'data': {'message': 'Staff member deactivated'}})
