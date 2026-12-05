"""Industry packages loader — auto-discovers and registers packages."""
from app.config_engine.registry import feature_registry


def load_packages(app):
    """Load all industry packages."""
    from app.packages.retail import register_retail_package
    from app.packages.restaurant import register_restaurant_package
    from app.packages.pharmacy import register_pharmacy_package

    register_retail_package(app)
    register_restaurant_package(app)
    register_pharmacy_package(app)
