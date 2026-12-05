"""Retail package — full Phase 1 implementation."""
from app.config_engine.registry import feature_registry


def register_retail_package(app):
    """Register retail-specific features."""
    feature_registry.register('pos_checkout', description='Point of sale checkout terminal')
    feature_registry.register('barcode_scan', description='Barcode scanning support')
    feature_registry.register('inventory_basic', description='Basic inventory management')
    feature_registry.register('gst_tax', description='Indian GST tax calculation')
    feature_registry.register('hold_recall', depends_on=['pos_checkout'], description='Hold and recall sales')
    feature_registry.register('shift_management', description='Cash register shift management')
    feature_registry.register('daily_reports', description='Daily sales and tax reports')
    feature_registry.register('mrp_pricing', description='MRP-based pricing with discounts')
