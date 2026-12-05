import { useState, useEffect, useCallback } from 'react';
import { Eye, Ban } from 'lucide-react';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Badge from '../../components/ui/Badge';
import Table from '../../components/ui/Table';
import ReceiptModal from '../../components/ReceiptModal';
import { getDailySales } from '../../services/reports.api';
import type { DailySalesData } from '../../services/reports.api';
import { voidSale } from '../../services/pos.api';
import { formatINR } from '../../utils/currency';
import { extractErrorMessage } from '../../services/api';
import type { Sale } from '../../types/models';

export default function DailySalesReport() {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState<DailySalesData | null>(null);
  const [error, setError] = useState('');
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);

  const loadReport = useCallback(async () => {
    setError('');
    try {
      const res = await getDailySales(date);
      setData(res);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load daily sales'));
    }
  }, [date]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Daily Sales Report</h2>
          <p className="text-sm text-gray-500">Revenue, GST collected, and payment method breakdown</p>
        </div>
        <div className="w-48">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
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
          emptyMessage="No sales recorded for this date"
          columns={[
            { key: 'invoice_number', header: 'Invoice #', render: (s) => <span className="font-semibold">{s.invoice_number}</span> },
            {
              key: 'completed_at',
              header: 'Time',
              render: (s) => (s.completed_at ? new Date(s.completed_at).toLocaleTimeString('en-IN') : '—'),
            },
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
