"""Idempotency middleware — prevents duplicate POST processing."""
import hashlib
import json
from flask import request, g, jsonify

# In-memory cache for dev; use Redis in production
_idempotency_cache: dict[str, dict] = {}


def register_idempotency_middleware(app):
    """Register idempotency key checking on POST requests."""

    @app.before_request
    def check_idempotency_key():
        if request.method != 'POST':
            return
        if not request.path.startswith('/api/'):
            return

        idempotency_key = request.headers.get('X-Idempotency-Key')
        if not idempotency_key:
            return  # Optional — not all POSTs require it

        g.idempotency_key = idempotency_key
        cache_key = _build_cache_key(idempotency_key, request.path)

        cached = _idempotency_cache.get(cache_key)
        if cached:
            return jsonify(cached['body']), cached['status_code']

    @app.after_request
    def store_idempotency_response(response):
        if request.method != 'POST':
            return response
        if not request.path.startswith('/api/'):
            return response

        idempotency_key = getattr(g, 'idempotency_key', None)
        if not idempotency_key:
            return response

        if response.status_code in (200, 201):
            cache_key = _build_cache_key(idempotency_key, request.path)
            try:
                body = response.get_json()
            except Exception:
                body = None
            if body is not None:
                _idempotency_cache[cache_key] = {
                    'body': body,
                    'status_code': response.status_code,
                }

        return response


def _build_cache_key(idempotency_key: str, path: str) -> str:
    """Build a unique cache key from the idempotency key and request path."""
    raw = f'{idempotency_key}:{path}'
    return hashlib.sha256(raw.encode()).hexdigest()


def clear_idempotency_cache():
    """Clear the cache (useful in testing)."""
    _idempotency_cache.clear()
