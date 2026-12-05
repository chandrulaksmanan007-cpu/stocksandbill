"""Excel (.xlsx) export service — creates neat daily, monthly, and annual workbooks."""
import os
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment

EXPORTS_ROOT = os.path.abspath(
    os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'exports')
)


def export_period_to_excel(summary: dict, period: str, ref_date: str) -> str:
    """Create a formatted Excel workbook in backend/exports/{period}/ and return its path."""
    folder = os.path.join(EXPORTS_ROOT, period)
    os.makedirs(folder, exist_ok=True)
    filename = f'sales_{period}_{ref_date}.xlsx'
    filepath = os.path.join(folder, filename)

    wb = Workbook()
    header_fill = PatternFill(start_color='4F46E5', end_color='4F46E5', fill_type='solid')
    header_font = Font(color='FFFFFF', bold=True)

    # ── Sheet 1: Summary ──
    ws_sum = wb.active
    ws_sum.title = 'Summary'
    ws_sum.append(['RetailPOS India — Sales Report', f'{period.upper()} ({ref_date})'])
    ws_sum['A1'].font = Font(bold=True, size=14)
    ws_sum.append([])
    ws_sum.append(['Metric', 'Value (INR)'])
    for cell in ws_sum[3]:
        cell.fill = header_fill
        cell.font = header_font

    ws_sum.append(['Total Gross Sales', summary.get('total_sales', 0)])
    ws_sum.append(['Net Revenue (Ex-Tax)', summary.get('net_revenue', 0)])
    ws_sum.append(['Total GST Tax', summary.get('total_tax', 0)])
    ws_sum.append(['Total Discounts', summary.get('total_discounts', 0)])
    ws_sum.append(['Total Transactions', summary.get('transaction_count', 0)])
    pb = summary.get('payment_breakdown', {})
    ws_sum.append(['Cash Sales', pb.get('cash', 0)])
    ws_sum.append(['Card Sales', pb.get('card', 0)])
    ws_sum.append(['UPI Sales', pb.get('upi', 0)])
    ws_sum.column_dimensions['A'].width = 28
    ws_sum.column_dimensions['B'].width = 20

    # ── Sheet 2: Invoices ──
    ws_inv = wb.create_sheet(title='Invoices')
    inv_headers = ['Invoice #', 'Date & Time', 'Staff', 'Payment', 'Subtotal', 'GST Tax', 'Grand Total']
    ws_inv.append(inv_headers)
    for cell in ws_inv[1]:
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal='center')

    for s in summary.get('sales', []):
        ws_inv.append([
            s.get('invoice_number', ''),
            s.get('completed_at', ''),
            s.get('staff_name') or '-',
            (s.get('payment_method') or '').upper(),
            s.get('subtotal', 0),
            s.get('tax_total', 0),
            s.get('grand_total', 0),
        ])
    for col_letter, width in [('A', 20), ('B', 24), ('C', 18), ('D', 12), ('E', 14), ('F', 14), ('G', 14)]:
        ws_inv.column_dimensions[col_letter].width = width

    # ── Sheet 3: Top Products ──
    ws_prod = wb.create_sheet(title='Top Products')
    ws_prod.append(['Product Name', 'Qty Sold', 'Revenue (INR)'])
    for cell in ws_prod[1]:
        cell.fill = header_fill
        cell.font = header_font

    for tp in summary.get('top_products', []):
        ws_prod.append([tp.get('name', ''), tp.get('qty', 0), tp.get('revenue', 0)])
    ws_prod.column_dimensions['A'].width = 30
    ws_prod.column_dimensions['B'].width = 14
    ws_prod.column_dimensions['C'].width = 18

    wb.save(filepath)
    return filepath
