"""Role-based access control decorators."""
from functools import wraps
from flask import g, jsonify
from flask_jwt_extended import get_jwt


def role_required(*allowed_roles):
    """Decorator that restricts access to users with specified roles."""
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            claims = get_jwt()
            user_role = claims.get('role', '')
            if user_role not in allowed_roles:
                return jsonify({
                    'success': False,
                    'error': f'Access denied. Required roles: {", ".join(allowed_roles)}'
                }), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def permission_required(*permissions):
    """Decorator that restricts access to users with specified permissions."""
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            claims = get_jwt()
            user_role = claims.get('role', '')
            # Admin has all permissions
            if user_role == 'admin':
                return fn(*args, **kwargs)

            # Check role-based permissions
            from app.models.auth import Role
            role = Role.query.filter_by(
                name=user_role,
                tenant_id=g.tenant_id
            ).first()
            if not role:
                return jsonify({
                    'success': False,
                    'error': 'Role not found'
                }), 403

            import json
            role_permissions = json.loads(role.permissions) if role.permissions else []
            if not all(p in role_permissions for p in permissions):
                return jsonify({
                    'success': False,
                    'error': f'Missing permissions: {", ".join(permissions)}'
                }), 403

            return fn(*args, **kwargs)
        return wrapper
    return decorator
