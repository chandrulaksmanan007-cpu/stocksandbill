"""Staff model — StaffMember (staff_name, id_number, phone_number)."""
from app.extensions import db
from app.models.base import TenantScopedBase


class StaffMember(TenantScopedBase, db.Model):
    """Store staff member for POS billing attribution and directory."""
    __tablename__ = 'staff_members'

    id = db.Column(db.Integer, primary_key=True)
    staff_name = db.Column(db.String(200), nullable=False)
    id_number = db.Column(db.String(50), nullable=False)
    phone_number = db.Column(db.String(30), nullable=False)
    role = db.Column(db.String(50), nullable=False, default='cashier')
    is_active = db.Column(db.Boolean, default=True, nullable=False)

    __table_args__ = (
        db.UniqueConstraint('id_number', 'tenant_id', name='uq_staff_id_number_tenant'),
    )

    def __repr__(self):
        return f'<StaffMember {self.staff_name} ({self.id_number})>'
