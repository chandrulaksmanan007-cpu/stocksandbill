"""Application factory — serves both API v1 and built frontend SPA in single-click mode."""
import os
from flask import Flask, send_from_directory, jsonify
from config import config_by_name
from app.extensions import db, migrate, ma, jwt, cors


def _ensure_sqlite_columns():
    """Safely add new columns to existing SQLite tables without losing data."""
    try:
        from sqlalchemy import inspect, text
        inspector = inspect(db.engine)
        if 'sales' in inspector.get_table_names():
            cols = {c['name'] for c in inspector.get_columns('sales')}
            if 'staff_id' not in cols:
                db.session.execute(text('ALTER TABLE sales ADD COLUMN staff_id INTEGER'))
            if 'staff_name' not in cols:
                db.session.execute(text('ALTER TABLE sales ADD COLUMN staff_name VARCHAR(200)'))
            db.session.commit()
    except Exception:
        db.session.rollback()


def create_app(config_name='development'):
    """Create and configure the Flask application."""
    backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    dist_dir = os.path.abspath(os.path.join(backend_dir, '..', 'frontend', 'dist'))

    app = Flask(__name__, static_folder=dist_dir if os.path.isdir(dist_dir) else None)
    app.config.from_object(config_by_name.get(config_name, config_by_name['default']))

    # Initialize extensions
    db.init_app(app)
    migrate.init_app(app, db)
    ma.init_app(app)
    jwt.init_app(app)
    cors.init_app(app, resources={r"/api/*": {"origins": "*"}})

    # Register middleware
    from app.core.tenant_middleware import register_tenant_middleware
    register_tenant_middleware(app)

    from app.core.idempotency import register_idempotency_middleware
    register_idempotency_middleware(app)

    from app.api.error_handlers import register_error_handlers
    register_error_handlers(app)

    # Register API blueprints
    from app.api import api_bp
    app.register_blueprint(api_bp, url_prefix='/api/v1')

    # Health check endpoint
    @app.route('/api/v1/health')
    def health():
        return jsonify({'success': True, 'data': {'status': 'ok'}})

    # Load industry packages
    from app.packages import load_packages
    load_packages(app)

    # Create tables & auto-seed demo store in non-testing mode
    with app.app_context():
        from app import models  # noqa: F401
        db.create_all()
        _ensure_sqlite_columns()
        if config_name != 'testing':
            from seed import ensure_demo_seeded
            ensure_demo_seeded()

    # Serve built React frontend SPA for single-click lightweight execution
    @app.route('/', defaults={'path': ''})
    @app.route('/<path:path>')
    def serve_spa(path):
        if path.startswith('api/'):
            return jsonify({'success': False, 'error': 'Endpoint not found'}), 404
        if os.path.isdir(dist_dir):
            target = os.path.join(dist_dir, path)
            if path and os.path.isfile(target):
                return send_from_directory(dist_dir, path)
            index_file = os.path.join(dist_dir, 'index.html')
            if os.path.isfile(index_file):
                return send_from_directory(dist_dir, 'index.html')
        return jsonify({
            'success': True,
            'message': 'POS Platform API is running. Build frontend (npm run build) for single-click UI.',
        })

    return app
