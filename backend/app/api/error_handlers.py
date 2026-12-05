"""Flask error handlers for the API."""
from flask import jsonify
from app.core.exceptions import AppError


def register_error_handlers(app):
    """Register error handlers on the Flask app."""

    @app.errorhandler(AppError)
    def handle_app_error(error):
        return jsonify(error.to_dict()), error.status_code

    @app.errorhandler(404)
    def handle_not_found(error):
        return jsonify({'success': False, 'error': 'Resource not found'}), 404

    @app.errorhandler(405)
    def handle_method_not_allowed(error):
        return jsonify({'success': False, 'error': 'Method not allowed'}), 405

    @app.errorhandler(500)
    def handle_internal_error(error):
        return jsonify({'success': False, 'error': 'Internal server error'}), 500
