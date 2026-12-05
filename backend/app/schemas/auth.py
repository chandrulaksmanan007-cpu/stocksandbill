"""Auth schemas — Login, Register, User, Tenant."""
from marshmallow import Schema, fields, validate


class LoginSchema(Schema):
    """Login request schema."""
    email = fields.Email(required=True)
    password = fields.String(required=True, validate=validate.Length(min=4))


class RegisterSchema(Schema):
    """Registration request schema."""
    email = fields.Email(required=True)
    password = fields.String(required=True, validate=validate.Length(min=6))
    full_name = fields.String(required=False, allow_none=True)
    role = fields.String(load_default='cashier', validate=validate.OneOf(['admin', 'cashier', 'manager']))
    tenant_id = fields.Integer(required=False)
    outlet_id = fields.Integer(required=False, allow_none=True)
    tenant_name = fields.String(required=False)
    industry_type = fields.String(required=False, load_default='retail')


class UserSchema(Schema):
    """User response schema."""
    id = fields.Integer(dump_only=True)
    email = fields.Email()
    full_name = fields.Method('get_full_name')
    role = fields.String()
    tenant_id = fields.Integer()
    outlet_id = fields.Integer(allow_none=True)
    is_active = fields.Boolean()
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)

    def get_full_name(self, obj):
        if getattr(obj, 'full_name', None):
            return obj.full_name
        return obj.email.split('@')[0].replace('.', ' ').title()


class TenantSchema(Schema):
    """Tenant response schema."""
    id = fields.Integer(dump_only=True)
    name = fields.String()
    industry_type = fields.String()
    config = fields.Method('get_config_dict')
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)

    def get_config_dict(self, obj):
        return obj.get_config() if hasattr(obj, 'get_config') else {}
