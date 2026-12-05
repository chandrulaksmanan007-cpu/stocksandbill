"""Auth routes — register, login, user management."""
from flask import request, jsonify, g
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.api import api_bp
from app.core.auth import register_user, login_user
from app.core.rbac import role_required
from app.schemas.auth import LoginSchema, RegisterSchema, UserSchema
from app.models.auth import User, Tenant
from app.extensions import db

login_schema = LoginSchema()
register_schema = RegisterSchema()
user_schema = UserSchema()
users_schema = UserSchema(many=True)


@api_bp.route('/auth/register', methods=['POST'])
def register():
    """Register a new user (and optionally a new tenant)."""
    data = request.get_json() or {}
    errors = register_schema.validate(data)
    if errors:
        return jsonify({'success': False, 'error': 'Validation failed', 'details': errors}), 400

    parsed = register_schema.load(data)

    tenant_id = parsed.get('tenant_id')
    if not tenant_id:
        tenant = Tenant(
            name=parsed.get('tenant_name', 'My Business'),
            industry_type=parsed.get('industry_type', 'retail'),
        )
        db.session.add(tenant)
        db.session.flush()
        tenant_id = tenant.id

    user = register_user(
        email=parsed['email'],
        password=parsed['password'],
        role=parsed.get('role', 'admin'),
        tenant_id=tenant_id,
        outlet_id=parsed.get('outlet_id', 1),
        full_name=parsed.get('full_name'),
    )

    return jsonify({
        'success': True,
        'data': user_schema.dump(user),
    }), 201


@api_bp.route('/auth/login', methods=['POST'])
def login():
    """Login and receive a JWT token."""
    data = request.get_json() or {}
    errors = login_schema.validate(data)
    if errors:
        return jsonify({'success': False, 'error': 'Validation failed', 'details': errors}), 400

    parsed = login_schema.load(data)
    result = login_user(parsed['email'], parsed['password'])

    return jsonify({
        'success': True,
        'data': result,
    }), 200


@api_bp.route('/auth/me', methods=['GET'])
@jwt_required()
def get_me():
    """Get current user profile."""
    user_id = get_jwt_identity()
    user = db.session.get(User, int(user_id))
    if not user:
        return jsonify({'success': False, 'error': 'User not found'}), 404

    return jsonify({
        'success': True,
        'data': user_schema.dump(user),
    })


@api_bp.route('/auth/users', methods=['GET'])
@jwt_required()
@role_required('admin')
def get_users():
    """Get all users for the tenant (admin only)."""
    users = User.query.filter_by(tenant_id=g.tenant_id).all()
    return jsonify({
        'success': True,
        'data': users_schema.dump(users),
    })
