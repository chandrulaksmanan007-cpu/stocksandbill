"""Config & Store Profile routes — tenant info, feature flags, language, and multi-store profiles."""
from decimal import Decimal
from flask import request, jsonify, g
from flask_jwt_extended import jwt_required, create_access_token, verify_jwt_in_request

from app.api import api_bp
from app.extensions import db
from app.models.auth import Tenant, User
from app.models.tax import TaxSlab
from app.models.catalog import Category
from app.config_engine.registry import feature_registry
from app.core.auth import hash_password
from app.core.rbac import role_required

SUPPORTED_LANGUAGES = {'en', 'ta', 'hi', 'ml', 'kn', 'te'}
DEFAULT_FEATURES = [
    'pos_checkout', 'barcode_scan', 'inventory_basic',
    'gst_tax', 'hold_recall', 'shift_management', 'daily_reports', 'mrp_pricing',
]


def _serialize_tenant(tenant: Tenant) -> dict:
    stored = tenant.get_config()
    return {
        'id': tenant.id,
        'name': tenant.name,
        'industry_type': tenant.industry_type,
        'gstin': stored.get('gstin', ''),
        'address': stored.get('address', ''),
        'phone': stored.get('phone', ''),
        'currency': stored.get('currency', 'INR'),
        'language': stored.get('language', 'en'),
    }


def _issue_token_for_user(user: User) -> dict:
    claims = {
        'tenant_id': user.tenant_id,
        'outlet_id': user.outlet_id or 1,
        'user_id': user.id,
        'role': user.role,
    }
    token = create_access_token(identity=str(user.id), additional_claims=claims)
    return {
        'access_token': token,
        'user': {
            'id': user.id,
            'email': user.email,
            'full_name': user.display_name,
            'role': user.role,
            'tenant_id': user.tenant_id,
            'outlet_id': user.outlet_id or 1,
            'is_active': user.is_active,
            'created_at': user.created_at.isoformat() if user.created_at else '',
            'updated_at': user.updated_at.isoformat() if user.updated_at else '',
        },
    }


@api_bp.route('/config', methods=['GET'])
@jwt_required()
def get_tenant_config():
    """Get tenant details, enabled features, and all available features."""
    tenant = db.session.get(Tenant, g.tenant_id)
    if not tenant:
        return jsonify({'success': False, 'error': 'Tenant not found'}), 404

    stored = tenant.get_config()
    enabled_features = stored.get('features')
    if enabled_features is None:
        enabled_features = list(DEFAULT_FEATURES)

    all_features = feature_registry.get_all_features()
    return jsonify({
        'success': True,
        'data': {
            'tenant': _serialize_tenant(tenant),
            'features': enabled_features,
            'available_features': list(all_features.values()),
        }
    })


@api_bp.route('/config', methods=['PUT'])
@jwt_required()
@role_required('admin')
def update_tenant_config():
    """Update tenant business info, language, and/or feature toggles."""
    tenant = db.session.get(Tenant, g.tenant_id)
    if not tenant:
        return jsonify({'success': False, 'error': 'Tenant not found'}), 404

    data = request.get_json() or {}
    if 'name' in data and data['name']:
        tenant.name = data['name']
    if 'industry_type' in data and data['industry_type']:
        tenant.industry_type = data['industry_type']

    stored = tenant.get_config()
    for key in ('gstin', 'address', 'phone', 'currency', 'features'):
        if key in data:
            stored[key] = data[key]

    if 'language' in data and data['language'] in SUPPORTED_LANGUAGES:
        stored['language'] = data['language']

    tenant.set_config(stored)
    db.session.commit()

    return jsonify({
        'success': True,
        'data': {
            'tenant': _serialize_tenant(tenant),
            'features': stored.get('features', list(DEFAULT_FEATURES)),
        }
    })


@api_bp.route('/config/language', methods=['PUT'])
@jwt_required()
def update_tenant_language():
    """Update preferred language for the current store (any authenticated user)."""
    data = request.get_json() or {}
    lang = data.get('language', 'en')
    if lang not in SUPPORTED_LANGUAGES:
        return jsonify({'success': False, 'error': f'Unsupported language: {lang}'}), 400

    tenant = db.session.get(Tenant, g.tenant_id)
    if not tenant:
        return jsonify({'success': False, 'error': 'Tenant not found'}), 404

    stored = tenant.get_config()
    stored['language'] = lang
    tenant.set_config(stored)
    db.session.commit()

    return jsonify({'success': True, 'data': {'language': lang}})


# ── Store Profiles (Multi-Store Creation & Switching) ──────────────────────

@api_bp.route('/stores', methods=['GET'])
@jwt_required()
def list_stores():
    """List available store profiles."""
    tenants = Tenant.query.order_by(Tenant.id.asc()).all()
    return jsonify({
        'success': True,
        'data': [_serialize_tenant(t) for t in tenants],
    })


@api_bp.route('/stores', methods=['POST'])
def create_store_profile():
    """Create a new store profile with default GST slabs and admin user.

    Works both when authenticated (adds profile & switches into it) and from Login.
    """
    verify_jwt_in_request(optional=True)
    current_user = None
    if getattr(g, 'user_id', None):
        current_user = db.session.get(User, int(g.user_id))

    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    if not name:
        return jsonify({'success': False, 'error': 'Store name is required'}), 400

    language = data.get('language', 'en')
    if language not in SUPPORTED_LANGUAGES:
        language = 'en'

    industry_type = data.get('industry_type', 'retail')
    if industry_type not in ('retail', 'restaurant', 'pharmacy'):
        industry_type = 'retail'

    tenant = Tenant(name=name, industry_type=industry_type)
    tenant.set_config({
        'gstin': data.get('gstin', ''),
        'address': data.get('address', ''),
        'phone': data.get('phone', ''),
        'currency': 'INR',
        'language': language,
        'features': list(DEFAULT_FEATURES),
    })
    db.session.add(tenant)
    db.session.flush()

    # Seed standard Indian GST slabs + default category for the new store
    slabs = [
        TaxSlab(name='GST 0% (Exempt)', cgst_rate=0, sgst_rate=0, igst_rate=0, cess_rate=0, tenant_id=tenant.id, outlet_id=1),
        TaxSlab(name='GST 5%', cgst_rate=Decimal('2.5'), sgst_rate=Decimal('2.5'), igst_rate=0, cess_rate=0, tenant_id=tenant.id, outlet_id=1),
        TaxSlab(name='GST 12%', cgst_rate=Decimal('6'), sgst_rate=Decimal('6'), igst_rate=0, cess_rate=0, tenant_id=tenant.id, outlet_id=1),
        TaxSlab(name='GST 18%', cgst_rate=Decimal('9'), sgst_rate=Decimal('9'), igst_rate=0, cess_rate=0, tenant_id=tenant.id, outlet_id=1),
        TaxSlab(name='GST 28%', cgst_rate=Decimal('14'), sgst_rate=Decimal('14'), igst_rate=0, cess_rate=0, tenant_id=tenant.id, outlet_id=1),
    ]
    db.session.add_all(slabs)
    db.session.add(Category(name='General', tenant_id=tenant.id, outlet_id=1))

    # Create admin user for the new store
    email = (data.get('email') or '').strip()
    password = data.get('password') or ''
    if current_user and not email:
        user = User(
            email=current_user.email,
            full_name=data.get('full_name') or current_user.display_name,
            password_hash=current_user.password_hash,
            role='admin',
            tenant_id=tenant.id,
            outlet_id=1,
            is_active=True,
        )
    else:
        if not email or len(password) < 4:
            db.session.rollback()
            return jsonify({'success': False, 'error': 'Admin email and password (min 4 chars) are required'}), 400
        user = User(
            email=email,
            full_name=data.get('full_name') or email.split('@')[0].title(),
            password_hash=hash_password(password),
            role='admin',
            tenant_id=tenant.id,
            outlet_id=1,
            is_active=True,
        )

    db.session.add(user)
    db.session.commit()

    auth_payload = _issue_token_for_user(user)
    return jsonify({
        'success': True,
        'data': {
            'store': _serialize_tenant(tenant),
            'access_token': auth_payload['access_token'],
            'user': auth_payload['user'],
        }
    }), 201


@api_bp.route('/stores/<int:store_id>/switch', methods=['POST'])
@jwt_required()
def switch_store_profile(store_id: int):
    """Switch the active session into another store profile."""
    tenant = db.session.get(Tenant, store_id)
    if not tenant:
        return jsonify({'success': False, 'error': 'Store profile not found'}), 404

    current_user = db.session.get(User, int(g.user_id))
    if not current_user:
        return jsonify({'success': False, 'error': 'Current user not found'}), 404

    target_user = User.query.filter_by(
        tenant_id=store_id, email=current_user.email, is_active=True
    ).first()

    if not target_user and current_user.role == 'admin':
        target_user = User(
            email=current_user.email,
            full_name=current_user.display_name,
            password_hash=current_user.password_hash,
            role='admin',
            tenant_id=store_id,
            outlet_id=1,
            is_active=True,
        )
        db.session.add(target_user)
        db.session.commit()

    if not target_user:
        return jsonify({'success': False, 'error': 'You do not have access to this store profile'}), 403

    auth_payload = _issue_token_for_user(target_user)
    return jsonify({
        'success': True,
        'data': {
            'store': _serialize_tenant(tenant),
            'access_token': auth_payload['access_token'],
            'user': auth_payload['user'],
        }
    })
