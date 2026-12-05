"""Application exception hierarchy and Flask error handlers."""


class AppError(Exception):
    """Base application error."""
    status_code = 500

    def __init__(self, message='An error occurred', status_code=None, payload=None):
        super().__init__(message)
        self.message = message
        if status_code is not None:
            self.status_code = status_code
        self.payload = payload

    def to_dict(self):
        rv = {'success': False, 'error': self.message}
        if self.payload:
            rv['details'] = self.payload
        return rv


class NotFoundError(AppError):
    """Resource not found."""
    status_code = 404

    def __init__(self, message='Resource not found'):
        super().__init__(message, self.status_code)


class ValidationError(AppError):
    """Input validation error."""
    status_code = 400

    def __init__(self, message='Validation error', errors=None):
        super().__init__(message, self.status_code, payload=errors)


class AuthError(AppError):
    """Authentication/authorization error."""
    status_code = 401

    def __init__(self, message='Authentication required'):
        super().__init__(message, self.status_code)


class ForbiddenError(AppError):
    """Access forbidden."""
    status_code = 403

    def __init__(self, message='Access denied'):
        super().__init__(message, self.status_code)


class ConflictError(AppError):
    """Conflict (e.g., duplicate resource)."""
    status_code = 409

    def __init__(self, message='Resource conflict'):
        super().__init__(message, self.status_code)


class InsufficientStockError(AppError):
    """Not enough stock."""
    status_code = 400

    def __init__(self, product_name='', available=0, requested=0):
        message = f'Insufficient stock for {product_name}: available={available}, requested={requested}'
        super().__init__(message, self.status_code)
