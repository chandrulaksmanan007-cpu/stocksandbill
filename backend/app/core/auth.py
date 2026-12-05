"""JWT authentication — login, register, password hashing."""
from werkzeug.security import generate_password_hash, check_password_hash
from flask_jwt_extended import create_access_token

from app.extensions import db
from app.models.auth import User, Tenant
from app.core.exceptions import AuthError, ValidationError as AppValidationError


def hash_password(password: str) -> str:
    """Hash a password using werkzeug."""
    return generate_password_hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    """Verify a password against its hash."""
    return check_password_hash(password_hash, password)


def register_user(email: str, password: str, role: str, tenant_id: int,
                   outlet_id: int | None = None, full_name: str | None = None) -> User:
    """Register a new user."""
    existing = User.query.filter_by(email=email, tenant_id=tenant_id).first()
    if existing:
        raise AppValidationError(f'User with email {email} already exists')

    user = User(
        email=email,
        full_name=full_name or email.split('@')[0].replace('.', ' ').title(),
        password_hash=hash_password(password),
        role=role,
        tenant_id=tenant_id,
        outlet_id=outlet_id or 1,
        is_active=True,
    )
    db.session.add(user)
    db.session.commit()
    return user


def login_user(email: str, password: str) -> dict:
    """Authenticate a user and return JWT token."""
    user = User.query.filter_by(email=email).first()
    if not user or not verify_password(password, user.password_hash):
        raise AuthError('Invalid email or password')

    if not user.is_active:
        raise AuthError('User account is deactivated')

    additional_claims = {
        'tenant_id': user.tenant_id,
        'outlet_id': user.outlet_id or 1,
        'user_id': user.id,
        'role': user.role,
    }
    access_token = create_access_token(
        identity=str(user.id),
        additional_claims=additional_claims,
    )
    return {
        'access_token': access_token,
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
        }
    }
