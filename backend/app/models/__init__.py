"""Models package — imports all models for Alembic discovery."""
from app.models.base import TenantScopedBase
from app.models.auth import Tenant, User, Role
from app.models.catalog import Category, Product, Variant
from app.models.tax import TaxSlab, TaxGroup
from app.models.inventory import StockLedgerEntry, StockAdjustment
from app.models.transaction import Sale, SaleLineItem, HoldRecall
from app.models.shift import Shift, CashMovement
from app.models.staff import StaffMember
from app.models.warehouse import WarehouseEntry

__all__ = [
    'TenantScopedBase',
    'Tenant', 'User', 'Role',
    'Category', 'Product', 'Variant',
    'TaxSlab', 'TaxGroup',
    'StockLedgerEntry', 'StockAdjustment',
    'Sale', 'SaleLineItem', 'HoldRecall',
    'Shift', 'CashMovement',
    'StaffMember', 'WarehouseEntry',
]
