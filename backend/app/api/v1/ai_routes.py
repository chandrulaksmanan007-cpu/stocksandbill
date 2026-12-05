"""Admin Shop AI Assistant — answers shop-specific questions for Admin only."""
from datetime import date, datetime, timedelta
from decimal import Decimal
from flask import request, jsonify, g
from flask_jwt_extended import jwt_required

from app.api import api_bp
from app.core.rbac import role_required
from app.models.auth import Tenant
from app.models.catalog import Product
from app.models.transaction import Sale
from app.models.shift import Shift
from app.models.staff import StaffMember
from app.models.warehouse import WarehouseEntry
from app.services.inventory_service import get_stock
from app.services.ledger_service import get_daily_summary


@api_bp.route('/admin/ai/ask', methods=['POST'])
@jwt_required()
@role_required('admin')
def ask_shop_ai():
    """Answer Admin's questions strictly regarding their own shop's live data."""
    data = request.get_json() or {}
    question = (data.get('question') or '').strip()
    if not question:
        return jsonify({'success': False, 'error': 'Question is required'}), 400

    q = question.lower()
    tenant = Tenant.query.filter_by(id=g.tenant_id).first()
    store_name = tenant.name if tenant else 'Your Store'
    outlet_id = g.outlet_id or 1
    today = date.today()

    # Guardrail: only answer shop-related questions
    shop_keywords = (
        'sale', 'sell', 'revenue', 'income', 'earn', 'today', 'yesterday', 'profit',
        'tax', 'gst', 'cgst', 'sgst', 'invoice', 'bill',
        'stock', 'inventory', 'product', 'item', 'low', 'out of stock', 'price', 'mrp',
        'warehouse', 'rack', 'location', 'supplier', 'whom', 'where', 'what',
        'staff', 'cashier', 'employee', 'billed', 'phone',
        'shift', 'drawer', 'cash', 'upi', 'card', 'variance', 'open', 'close',
        'shop', 'store', 'summary', 'overview', 'report', 'help', 'how many', 'total',
    )
    if not any(k in q for k in shop_keywords):
        return jsonify({
            'success': True,
            'data': {
                'answer': (
                    f"I am the **{store_name} Admin Assistant**. I can only answer questions "
                    "about your shop's **sales, GST tax, product stock, warehouse, staff, and shifts**."
                ),
            }
        })

    # Gather live shop metrics
    daily = get_daily_summary(outlet_id, today, g.tenant_id)
    products = Product.query.filter_by(tenant_id=g.tenant_id, is_active=True).all()
    stock_list = [(p, float(get_stock(p.id, outlet_id))) for p in products]
    low_stock = [(p, s) for p, s in stock_list if p.track_inventory and s <= 10]
    warehouse_items = WarehouseEntry.query.filter_by(tenant_id=g.tenant_id).order_by(WarehouseEntry.when.desc()).all()
    staff_members = StaffMember.query.filter_by(tenant_id=g.tenant_id, is_active=True).all()
    active_shift = Shift.query.filter_by(tenant_id=g.tenant_id, outlet_id=outlet_id, status='open').first()

    # Route intent
    if any(w in q for w in ('warehouse', 'rack', 'where', 'whom', 'supplier')):
        if not warehouse_items:
            ans = f"**{store_name} Warehouse:** No warehouse entries recorded yet."
        else:
            lines = [f"- **{w.what}** | Location: `{w.where}` | Whom: {w.whom} | Stock: **{float(w.current_stock):g}**" for w in warehouse_items[:10]]
            ans = f"**{store_name} Warehouse ({len(warehouse_items)} entries):**\n" + "\n".join(lines)
    elif any(w in q for w in ('staff', 'cashier', 'employee', 'billed')):
        if not staff_members:
            ans = f"**{store_name} Staff:** No staff members registered yet."
        else:
            lines = [f"- **{s.staff_name}** (ID: `{s.id_number}`, Phone: {s.phone_number}, Role: {s.role})" for s in staff_members]
            ans = f"**{store_name} Active Staff ({len(staff_members)}):**\n" + "\n".join(lines)
    elif any(w in q for w in ('low', 'out of stock', 'stock', 'inventory', 'product', 'item')):
        if 'low' in q or 'out' in q:
            if not low_stock:
                ans = f"All {len(products)} active products in **{store_name}** have healthy stock (> 10 units)."
            else:
                lines = [f"- **{p.name}** (SKU: {p.sku}): **{s:g}** left" for p, s in low_stock]
                ans = f"**Low Stock Alert ({len(low_stock)} items <= 10):**\n" + "\n".join(lines)
        else:
            total_units = sum(s for _, s in stock_list)
            lines = [f"- **{p.name}**: ₹{float(p.selling_price):,.2f} | Stock: **{s:g}**" for p, s in stock_list[:10]]
            ans = f"**{store_name} Inventory ({len(products)} products, {total_units:g} total units):**\n" + "\n".join(lines)
    elif any(w in q for w in ('shift', 'drawer', 'variance')):
        if active_shift:
            ans = (
                f"**Active Shift #{active_shift.id}** is currently **OPEN** "
                f"(Opening float: ₹{float(active_shift.opening_balance):,.2f}, "
                f"Today's Cash Sales: ₹{daily['payment_breakdown']['cash']:,.2f})."
            )
        else:
            last_shift = Shift.query.filter_by(tenant_id=g.tenant_id, outlet_id=outlet_id).order_by(Shift.id.desc()).first()
            if last_shift:
                ans = (
                    f"No shift is currently open. Last closed Shift #{last_shift.id} had "
                    f"expected ₹{float(last_shift.expected_balance or 0):,.2f}, "
                    f"actual ₹{float(last_shift.closing_balance or 0):,.2f}, "
                    f"variance ₹{float(last_shift.variance or 0):,.2f}."
                )
            else:
                ans = "No shifts have been opened yet."
    elif any(w in q for w in ('tax', 'gst', 'cgst', 'sgst')):
        ans = (
            f"**Today's GST Summary ({today.isoformat()}):**\n"
            f"- Total GST Collected: **₹{daily['total_tax']:,.2f}**\n"
            f"- Net Revenue (Ex-Tax): **₹{daily['net_revenue']:,.2f}**\n"
            f"- Gross Sales: **₹{daily['total_sales']:,.2f}** across {daily['transaction_count']} invoice(s)."
        )
    else:
        # Default: full shop overview (sales + stock + shift)
        ans = (
            f"**{store_name} — Today's Snapshot ({today.isoformat()}):**\n"
            f"- **Total Sales:** ₹{daily['total_sales']:,.2f} ({daily['transaction_count']} bills)\n"
            f"- **GST Collected:** ₹{daily['total_tax']:,.2f} | **Discounts:** ₹{daily['total_discounts']:,.2f}\n"
            f"- **Payments:** Cash ₹{daily['payment_breakdown']['cash']:,.2f} | "
            f"Card ₹{daily['payment_breakdown']['card']:,.2f} | UPI ₹{daily['payment_breakdown']['upi']:,.2f}\n"
            f"- **Catalog:** {len(products)} products ({len(low_stock)} low stock) | "
            f"**Warehouse:** {len(warehouse_items)} entries | **Staff:** {len(staff_members)} active"
        )

    return jsonify({'success': True, 'data': {'answer': ans}})
