"""Report routes — daily sales, tax summary, shift reports."""
from datetime import date
from flask import request, jsonify, g, send_file
from flask_jwt_extended import jwt_required

from app.api import api_bp
from app.services.ledger_service import (
    get_daily_summary, get_tax_summary, get_shift_summary, get_period_summary,
)
from app.services.export_service import export_period_to_excel


@api_bp.route('/reports/daily-sales', methods=['GET'])
@jwt_required()
def daily_sales_report():
    """Get daily sales summary."""
    date_str = request.args.get('date', date.today().isoformat())
    try:
        report_date = date.fromisoformat(date_str)
    except ValueError:
        return jsonify({'success': False, 'error': 'Invalid date format. Use YYYY-MM-DD'}), 400

    outlet_id = request.args.get('outlet_id', g.outlet_id or 1, type=int)
    summary = get_daily_summary(outlet_id, report_date, g.tenant_id)
    return jsonify({'success': True, 'data': summary})


@api_bp.route('/reports/tax-summary', methods=['GET'])
@jwt_required()
def tax_summary_report():
    """Get tax summary for a date or date range."""
    today = date.today().isoformat()
    start_str = request.args.get('start_date') or request.args.get('date', today)
    end_str = request.args.get('end_date') or start_str
    try:
        start_date = date.fromisoformat(start_str)
        end_date = date.fromisoformat(end_str)
    except ValueError:
        return jsonify({'success': False, 'error': 'Invalid date format. Use YYYY-MM-DD'}), 400

    outlet_id = request.args.get('outlet_id', g.outlet_id or 1, type=int)
    summary = get_tax_summary(outlet_id, start_date, g.tenant_id, end_date)
    return jsonify({'success': True, 'data': summary})


@api_bp.route('/reports/shift-summary/<int:shift_id>', methods=['GET'])
@jwt_required()
def shift_summary_report(shift_id):
    """Get financial summary for a shift."""
    summary = get_shift_summary(shift_id, g.tenant_id)
    return jsonify({'success': True, 'data': summary})


@api_bp.route('/reports/period-summary', methods=['GET'])
@jwt_required()
def period_summary_report():
    """Get daily, monthly, or annual sales summary with chart series."""
    period = request.args.get('period', 'daily').lower()
    if period not in ('daily', 'monthly', 'annual'):
        return jsonify({'success': False, 'error': 'period must be daily, monthly, or annual'}), 400
    date_str = request.args.get('date', date.today().isoformat())
    try:
        ref_date = date.fromisoformat(date_str)
    except ValueError:
        return jsonify({'success': False, 'error': 'Invalid date format. Use YYYY-MM-DD'}), 400

    outlet_id = request.args.get('outlet_id', g.outlet_id or 1, type=int)
    summary = get_period_summary(outlet_id, period, ref_date, g.tenant_id)
    return jsonify({'success': True, 'data': summary})


@api_bp.route('/reports/export-excel', methods=['GET'])
@jwt_required()
def export_excel_report():
    """Generate and download an Excel (.xlsx) report for daily, monthly, or annual."""
    period = request.args.get('period', 'daily').lower()
    if period not in ('daily', 'monthly', 'annual'):
        return jsonify({'success': False, 'error': 'period must be daily, monthly, or annual'}), 400
    date_str = request.args.get('date', date.today().isoformat())
    try:
        ref_date = date.fromisoformat(date_str)
    except ValueError:
        return jsonify({'success': False, 'error': 'Invalid date format. Use YYYY-MM-DD'}), 400

    outlet_id = request.args.get('outlet_id', g.outlet_id or 1, type=int)
    summary = get_period_summary(outlet_id, period, ref_date, g.tenant_id)
    filepath = export_period_to_excel(summary, period, ref_date.isoformat())
    return send_file(filepath, as_attachment=True)
