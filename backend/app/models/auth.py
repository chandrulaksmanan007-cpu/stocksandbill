"""Auth models — Tenant, User, Role."""
import json
from datetime import datetime, timezone
from app.extensions import db
from app.models.base import TenantScopedBase


class Tenant(db.Model):
    """Multi-tenant root entity."""
    __tablename__ = 'tenants'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    industry_type = db.Column(db.String(50), nullable=False, default='retail')
    config = db.Column(db.Text, default='{}')  # JSON config
    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    # Relationships
    users = db.relationship('User', backref='tenant', lazy='dynamic')

    def get_config(self) -> dict:
        return json.loads(self.config) if self.config else {}

    def set_config(self, config_dict: dict):
        self.config = json.dumps(config_dict)

    def __repr__(self):
        return f'<Tenant {self.name}>'


class User(TenantScopedBase, db.Model):
    """Application user."""
    __tablename__ = 'users'

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), nullable=False)
    full_name = db.Column(db.String(200), nullable=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(50), nullable=False, default='cashier')
    is_active = db.Column(db.Boolean, default=True, nullable=False)

    # Relationships
    shifts = db.relationship('Shift', backref='user', lazy='dynamic')

    __table_args__ = (
        db.UniqueConstraint('email', 'tenant_id', name='uq_user_email_tenant'),
    )

    @property
    def display_name(self) -> str:
        if self.full_name:
            return self.full_name
        return self.email.split('@')[0].replace('.', ' ').title()

    def __repr__(self):
        return f'<User {self.email}>'


class Role(TenantScopedBase, db.Model):
    """Role with permissions."""
    __tablename__ = 'roles'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(50), nullable=False)
    permissions = db.Column(db.Text, default='[]')  # JSON array of permissions

    def get_permissions(self) -> list:
        return json.loads(self.permissions) if self.permissions else []

    def set_permissions(self, perms: list):
        self.permissions = json.dumps(perms)

    __table_args__ = (
        db.UniqueConstraint('name', 'tenant_id', name='uq_role_name_tenant'),
    )

    def __repr__(self):
        return f'<Role {self.name}>'
