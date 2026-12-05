"""Shift service — open/close shifts, cash movements.

Uses db from extensions but no Flask request/response objects.
"""
from datetime import datetime, timezone
from decimal import Decimal
from app.extensions import db
from app.models.shift import Shift, CashMovement
from app.core.decimal_utils import round_currency, to_decimal
from app.core.exceptions import NotFoundError, ValidationError, ConflictError


def open_shift(user_id: int, outlet_id: int, opening_balance,
               tenant_id: int, notes: str = None) -> Shift:
    """Open a new cash register shift."""
    existing = Shift.query.filter_by(
        user_id=user_id,
        outlet_id=outlet_id,
        status='open',
        tenant_id=tenant_id,
    ).first()
    if existing:
        raise ConflictError('User already has an open shift at this outlet')

    shift = Shift(
        outlet_id=outlet_id,
        user_id=user_id,
        tenant_id=tenant_id,
        opening_balance=to_decimal(opening_balance),
        status='open',
        notes=notes,
    )
    db.session.add(shift)
    db.session.commit()
    return shift


def close_shift(shift_id: int, closing_balance, tenant_id: int,
                notes: str = None) -> Shift:
    """Close a shift and calculate variance."""
    shift = Shift.query.filter_by(
        id=shift_id,
        tenant_id=tenant_id,
        status='open',
    ).first()
    if not shift:
        raise NotFoundError('Open shift not found')

    closing_balance = to_decimal(closing_balance)
    expected = to_decimal(shift.opening_balance)

    movements = CashMovement.query.filter_by(shift_id=shift_id).all()
    for movement in movements:
        amount = to_decimal(movement.amount)
        if movement.type in ('cash_in', 'sale'):
            expected += amount
        elif movement.type == 'cash_out':
            expected -= amount

    expected = round_currency(expected)
    variance = round_currency(closing_balance - expected)

    shift.closed_at = datetime.now(timezone.utc).replace(tzinfo=None)
    shift.closing_balance = closing_balance
    shift.expected_balance = expected
    shift.variance = variance
    shift.status = 'closed'
    if notes:
        shift.notes = notes

    db.session.commit()
    return shift


def add_cash_movement(shift_id: int, movement_type: str, amount,
                      reason: str, tenant_id: int, outlet_id: int) -> CashMovement:
    """Add a cash in/out movement to a shift."""
    shift = Shift.query.filter_by(
        id=shift_id,
        tenant_id=tenant_id,
        status='open',
    ).first()
    if not shift:
        raise NotFoundError('Open shift not found')

    if movement_type not in ('cash_in', 'cash_out'):
        raise ValidationError('Movement type must be cash_in or cash_out')

    movement = CashMovement(
        shift_id=shift_id,
        tenant_id=tenant_id,
        outlet_id=outlet_id,
        type=movement_type,
        amount=to_decimal(amount),
        reason=reason,
    )
    db.session.add(movement)
    db.session.commit()
    return movement


def get_active_shift(user_id: int, outlet_id: int, tenant_id: int) -> Shift | None:
    """Get the currently active (open) shift for a user at an outlet."""
    return Shift.query.filter_by(
        user_id=user_id,
        outlet_id=outlet_id,
        status='open',
        tenant_id=tenant_id,
    ).first()


def get_shift(shift_id: int, tenant_id: int) -> Shift:
    """Get a shift by ID."""
    shift = Shift.query.filter_by(
        id=shift_id,
        tenant_id=tenant_id,
    ).first()
    if not shift:
        raise NotFoundError('Shift not found')
    return shift


def list_shifts(tenant_id: int, outlet_id: int = None, limit: int = 20) -> list[Shift]:
    """List shifts for a tenant/outlet, newest first."""
    query = Shift.query.filter_by(tenant_id=tenant_id)
    if outlet_id:
        query = query.filter_by(outlet_id=outlet_id)
    return query.order_by(Shift.id.desc()).limit(limit).all()
