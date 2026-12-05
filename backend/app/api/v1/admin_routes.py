"""Admin Database Explorer & Cloud/Network Info routes."""
import os
import socket
from decimal import Decimal
from datetime import datetime, date
from flask import request, jsonify, g
from flask_jwt_extended import jwt_required

from app.api import api_bp
from app.core.rbac import role_required
from app.models.auth import User
from app.models.catalog import Category, Product
from app.models.tax import TaxSlab
from app.models.inventory import StockLedgerEntry
from app.models.transaction import Sale, SaleLineItem
from app.models.shift import Shift, CashMovement
from app.models.staff import StaffMember
from app.models.warehouse import WarehouseEntry

TABLE_MAP = {
    'products': Product,
    'categories': Category,
    'tax_slabs': TaxSlab,
    'sales': Sale,
    'sale_line_items': SaleLineItem,
    'stock_ledger_entries': StockLedgerEntry,
    'warehouse_entries': WarehouseEntry,
    'staff_members': StaffMember,
    'shifts': Shift,
    'cash_movements': CashMovement,
    'users': User,
}


def _row_to_readable_dict(row) -> dict:
    result = {}
    for col in row.__table__.columns:
        if col.name == 'password_hash':
            continue
        val = getattr(row, col.name)
        if isinstance(val, Decimal):
            val = float(val)
        elif isinstance(val, (datetime, date)):
            val = val.isoformat()
        result[col.name] = val
    return result


@api_bp.route('/admin/database/tables', methods=['GET'])
@jwt_required()
@role_required('admin')
def list_database_tables():
    """List all human-readable tables and row counts for the current store."""
    tables = []
    for name, model in TABLE_MAP.items():
        count = model.query.filter_by(tenant_id=g.tenant_id).count()
        tables.append({'name': name, 'row_count': count})
    return jsonify({'success': True, 'data': tables})


@api_bp.route('/admin/database/tables/<string:table_name>', methods=['GET'])
@jwt_required()
@role_required('admin')
def get_database_table_rows(table_name: str):
    """Return human-readable rows for a specific table (scoped to current store)."""
    model = TABLE_MAP.get(table_name)
    if not model:
        return jsonify({'success': False, 'error': f'Unknown table: {table_name}'}), 404

    limit = min(request.args.get('limit', 200, type=int), 500)
    rows = model.query.filter_by(tenant_id=g.tenant_id).order_by(model.id.desc()).limit(limit).all()
    columns = [c.name for c in model.__table__.columns if c.name != 'password_hash']
    return jsonify({
        'success': True,
        'data': {
            'table': table_name,
            'columns': columns,
            'rows': [_row_to_readable_dict(r) for r in rows],
        }
    })


@api_bp.route('/admin/database/export', methods=['GET'])
@jwt_required()
@role_required('admin')
def export_readable_database():
    """Export the entire store database as a clean, human-readable JSON snapshot."""
    snapshot = {}
    for name, model in TABLE_MAP.items():
        rows = model.query.filter_by(tenant_id=g.tenant_id).order_by(model.id.asc()).all()
        snapshot[name] = [_row_to_readable_dict(r) for r in rows]
    return jsonify({'success': True, 'data': snapshot})


@api_bp.route('/system/network-info', methods=['GET'])
@jwt_required()
def get_network_info():
    """Return local LAN URL and optional Cloud URL for Android / mobile / remote access."""
    lan_ip = '127.0.0.1'
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(('8.8.8.8', 80))
            lan_ip = s.getsockname()[0]
    except Exception:
        try:
            lan_ip = socket.gethostbyname(socket.gethostname())
        except Exception:
            pass

    port = request.host.split(':')[-1] if ':' in request.host else '5000'
    cloud_url = os.environ.get('CLOUD_URL', '').strip() or None
    return jsonify({
        'success': True,
        'data': {
            'lan_ip': lan_ip,
            'port': port,
            'lan_url': f'http://{lan_ip}:{port}',
            'local_url': f'http://127.0.0.1:{port}',
            'cloud_url': cloud_url,
        }
    })
