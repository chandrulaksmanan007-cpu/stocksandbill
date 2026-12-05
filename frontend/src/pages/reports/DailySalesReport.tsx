import { useState, useEffect, useCallback } from 'react';
import { Eye, Ban, Download, BarChart2 } from 'lucide-react';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Table from '../../components/ui/Table';
import ReceiptModal from '../../components/ReceiptModal';
import {
  getPeriodSummary, downloadExcelReport, type PeriodSummaryData, type ReportPeriod,
} from '../../services/reports.api';
import { voidSale } from '../../services/pos.api';
import { formatINR } from '../../utils/currency';
import { extractErrorMessage } from '../../services/api';
import type { Sale } from '../../types/models';

export default function DailySalesReport() {
  const [period, setPeriod] = useState<ReportPeriod>('daily');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState<PeriodSummaryData | null>(null);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);

  const loadReport = useCallback(async () => {
    setError('');
    try {
      const res = await getPeriodSummary(period, date);
      setData(res);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load sales report'));
    }
  }, [period, date]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      await downloadExcelReport(period, date);
    } catch (err) {
      setError(extractErrorMessage(err, 'Excel export failed'));
    } finally {
      setExporting(false);
    }
  };

  const handleVoid = async (saleId: number) => {
    if (!window.confirm('Void this sale and restore inventory?')) return;
    try {
      await voidSale(saleId);
      await loadReport();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to void sale'));
    }
  };

  const totalPay =
    (data?.payment_breakdown.cash ?? 0) +
    (data?.payment_breakdown.card ?? 0) +
    (data?.payment_breakdown.upi ?? 0);

  const pct = (val: number) => (totalPay > 0 ? Math.round((val / totalPay) * 100) : 0);
  const maxSeriesSales = Math.max(1, ...(data?.series.map((s) => s.sales) ?? [1]));
  const maxProductRev = Math.max(1, ...(data?.top_products.map((p) => p.revenue) ?? [1]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <BarChart2 className="w-6 h-6 text-indigo-600" />
          <div>
            <h2 className="text-xl font-bold text-gray-900">Sales Analytics & Excel Reports</h2>
            <p className="text-sm text-gray-500">Daily, Monthly & Annual visual insights with .xlsx export</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-gray-200 bg-white p-1">
            {(['daily', 'monthly', 'annual'] as ReportPeriod[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors ${
                  period === p ? 'bg-indigo-600 text-white' : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <div className="w-40">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <Button variant="success" size="md" loading={exporting} onClick={handleExportExcel}>
            <Download className="w-4 h-4" />
            Export Excel (.xlsx)
          </Button>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card padding="md">
          <p className="text-xs text-gray-500">Total Sales (Gross)</p>
          <p className="text-xl font-bold text-indigo-600 mt-1">{formatINR(data?.total_sales ?? 0)}</p>
        </Card>
        <Card padding="md">
          <p className="text-xs text-gray-500">Net Revenue (Ex-Tax)</p>
          <p className="text-xl font-bold text-gray-900 mt-1">{formatINR(data?.net_revenue ?? 0)}</p>
        </Card>
        <Card padding="md">
          <p className="text-xs text-gray-500">Total GST Tax</p>
          <p className="text-xl font-bold text-emerald-600 mt-1">{formatINR(data?.total_tax ?? 0)}</p>
        </Card>
        <Card padding="md">
          <p className="text-xs text-gray-500">Total Discounts</p>
          <p className="text-xl font-bold text-amber-600 mt-1">{formatINR(data?.total_discounts ?? 0)}</p>
        </Card>
        <Card padding="md">
          <p className="text-xs text-gray-500">Transactions</p>
          <p className="text-xl font-bold text-gray-900 mt-1">{data?.transaction_count ?? 0}</p>
        </Card>
      </div>

      {/* Visual Data Analysis Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card header={`Revenue Trend (${period.toUpperCase()})`} padding="md">
          {!data || data.series.length === 0 ? (
            <p className="text-sm text-gray-400 py-8 text-center">No sales data in this period</p>
          ) : (
            <div className="space-y-2.5">
              {data.series.map((bucket) => {
                const widthPct = Math.max(4, Math.round((bucket.sales / maxSeriesSales) * 100));
                return (
                  <div key={bucket.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-gray-700">{bucket.label} ({bucket.count} bills)</span>
                      <span className="font-semibold text-indigo-600">{formatINR(bucket.sales)}</span>
                    </div>
                    <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-500 rounded-full transition-all" style={{ width: `${widthPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card header="Top Selling Products" padding="md">
          {!data || data.top_products.length === 0 ? (
            <p className="text-sm text-gray-400 py-8 text-center">No product sales in this period</p>
          ) : (
            <div className="space-y-2.5">
              {data.top_products.map((tp) => {
                const widthPct = Math.max(4, Math.round((tp.revenue / maxProductRev) * 100));
                return (
                  <div key={tp.name} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-gray-700 truncate max-w-[60%]">{tp.name} (×{tp.qty})</span>
                      <span className="font-semibold text-emerald-600">{formatINR(tp.revenue)}</span>
                    </div>
                    <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${widthPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Payment Breakdown Bars */}
      <Card header="Payment Method Breakdown" padding="md">
        <div className="space-y-3">
          {[
            { label: 'Cash', val: data?.payment_breakdown.cash ?? 0, color: 'bg-emerald-500' },
            { label: 'Card', val: data?.payment_breakdown.card ?? 0, color: 'bg-indigo-500' },
            { label: 'UPI', val: data?.payment_breakdown.upi ?? 0, color: 'bg-amber-500' },
          ].map((item) => (
            <div key={item.label} className="space-y-1">
              <div className="flex justify-between text-sm">
                <span className="font-medium text-gray-700">{item.label}</span>
                <span className="font-semibold text-gray-900">
                  {formatINR(item.val)} ({pct(item.val)}%)
                </span>
              </div>
              <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                <div className={`h-full ${item.color}`} style={{ width: `${pct(item.val)}%` }} />
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Sales Table */}
      <Card header="Completed Invoices" padding="none">
        <Table<Sale>
          data={data?.sales ?? []}
          rowKey={(s) => s.id}
          emptyMessage="No sales recorded for this period"
          columns={[
            { key: 'invoice_number', header: 'Invoice #', render: (s) => <span className="font-semibold">{s.invoice_number}</span> },
            {
              key: 'completed_at',
              header: 'Date & Time',
              render: (s) => (s.completed_at ? new Date(s.completed_at).toLocaleString('en-IN') : '—'),
            },
            { key: 'staff_name', header: 'Staff', render: (s) => s.staff_name || '—' },
            { key: 'items', header: 'Items', render: (s) => s.line_items?.length ?? 0 },
            { key: 'subtotal', header: 'Subtotal', render: (s) => formatINR(s.subtotal) },
            { key: 'tax_total', header: 'GST', render: (s) => formatINR(s.tax_total) },
            { key: 'grand_total', header: 'Total', render: (s) => <span className="font-bold">{formatINR(s.grand_total)}</span> },
            {
              key: 'payment_method',
              header: 'Method',
              render: (s) => <Badge variant="info">{s.payment_method.toUpperCase()}</Badge>,
            },
            {
              key: 'actions',
              header: 'Actions',
              render: (s) => (
                <div className="flex items-center gap-1">
                  <button onClick={() => setSelectedSale(s)} className="p-1.5 rounded hover:bg-gray-100 text-indigo-600" title="View Receipt">
                    <Eye className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleVoid(s.id)} className="p-1.5 rounded hover:bg-gray-100 text-rose-600" title="Void Sale">
                    <Ban className="w-4 h-4" />
                  </button>
                </div>
              ),
            },
          ]}
        />
      </Card>

      <ReceiptModal isOpen={!!selectedSale} onClose={() => setSelectedSale(null)} sale={selectedSale} />
    </div>
  );
}
