"""Tenant middleware — extracts tenant/outlet context from JWT claims."""
from flask import g, request
from flask_jwt_extended import get_jwt, verify_jwt_in_request


# Paths that do not require tenant context
PUBLIC_PATHS = [
    '/api/v1/auth/login',
    '/api/v1/auth/register',
    '/api/v1/health',
]


def register_tenant_middleware(app):
    """Register the before-request hook that sets g.tenant_id and g.outlet_id."""

    @app.before_request
    def set_tenant_context():
        # Skip for public endpoints and OPTIONS (CORS preflight)
        if request.method == 'OPTIONS':
            return
        if request.path in PUBLIC_PATHS:
            return
        if not request.path.startswith('/api/'):
            return

        try:
            verify_jwt_in_request()
            claims = get_jwt()
            g.tenant_id = claims.get('tenant_id')
            g.outlet_id = claims.get('outlet_id')
            g.user_id = claims.get('user_id')
            g.user_role = claims.get('role')
        except Exception:
            # Let flask-jwt-extended handle the error via its own decorators
            pass
