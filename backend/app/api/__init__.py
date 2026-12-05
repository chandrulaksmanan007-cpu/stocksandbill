"""API blueprints — registers all v1 route modules."""
from flask import Blueprint

api_bp = Blueprint('api', __name__)

from app.api.v1 import (  # noqa: E402, F401
    auth_routes,
    catalog_routes,
    pos_routes,
    inventory_routes,
    shift_routes,
    report_routes,
    config_routes,
    staff_routes,
    warehouse_routes,
    admin_routes,
    ai_routes,
)
