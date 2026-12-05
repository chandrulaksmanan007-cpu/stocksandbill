import { useState, useEffect, useCallback } from 'react';
import { Download } from 'lucide-react';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import Table from '../../components/ui/Table';
import { getTaxSummary } from '../../services/reports.api';
import type { TaxSummaryData, TaxSummaryRow } from '../../services/reports.api';
import { formatINR } from '../../utils/currency';
import { extractErrorMessage } from '../../services/api';

export default function TaxSummaryReport() {
  const today = new Date().toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [data, setData] = useState<TaxSummaryData | null>(null);
  const [error, setError] = useState('');

  const loadTax = useCallback(async () => {
    setError('');
    try {
      const res = await getTaxSummary(startDate, endDate);
      setData(res);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load GST tax report'));
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadTax();
  }, [loadTax]);

  const exportCSV = () => {
    if (!data) return;
    const headers = ['HSN Code', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Total Tax'];
    const rows = data.rows.map((r) => [r.hsn_code, r.taxable_value, r.cgst, r.sgst, r.igst, r.total_tax]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gst-summary-${startDate}-to-${endDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">GST & HSN Tax Summary</h2>
          <p className="text-sm text-gray-500">HSN-wise CGST, SGST, and IGST breakdown for GSTR-1 filing</p>
        </div>
        <div className="flex items-end gap-3">
          <Input label="From" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <Input label="To" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          <Button variant="outline" onClick={exportCSV} disabled={!data || data.rows.length === 0}>
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card padding="md">
          <p className="text-xs text-gray-500">Total Taxable Value</p>
          <p className="text-xl font-bold text-gray-900 mt-1">{formatINR(data?.total_taxable ?? 0)}</p>
        </Card>
        <Card padding="md">
          <p className="text-xs text-gray-500">Total CGST</p>
          <p className="text-xl font-bold text-indigo-600 mt-1">{formatINR(data?.total_cgst ?? 0)}</p>
        </Card>
        <Card padding="md">
          <p className="text-xs text-gray-500">Total SGST</p>
          <p className="text-xl font-bold text-indigo-600 mt-1">{formatINR(data?.total_sgst ?? 0)}</p>
        </Card>
        <Card padding="md">
          <p className="text-xs text-gray-500">Total IGST</p>
          <p className="text-xl font-bold text-gray-900 mt-1">{formatINR(data?.total_igst ?? 0)}</p>
        </Card>
        <Card padding="md">
          <p className="text-xs text-gray-500">Grand Total Tax</p>
          <p className="text-xl font-bold text-emerald-600 mt-1">{formatINR(data?.grand_total_tax ?? 0)}</p>
        </Card>
      </div>

      {/* Slab Summary */}
      {data && data.slab_breakdown.length > 0 && (
        <Card header="GST Slab Breakdown" padding="md">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {data.slab_breakdown.map((slab) => (
              <div key={slab.slab} className="p-3 rounded-lg bg-gray-50 border border-gray-200">
                <p className="text-xs font-semibold text-gray-500">{slab.slab}</p>
                <p className="text-base font-bold text-gray-900 mt-1">{formatINR(slab.total_tax)}</p>
                <p className="text-xs text-gray-400">on {formatINR(slab.taxable_value)}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* HSN Table */}
      <Card header="HSN-Wise Tax Breakdown" padding="none">
        <Table<TaxSummaryRow>
          data={data?.rows ?? []}
          rowKey={(r) => r.hsn_code}
          emptyMessage="No taxable sales in selected date range"
          columns={[
            { key: 'hsn_code', header: 'HSN Code', render: (r) => <span className="font-mono font-semibold">{r.hsn_code}</span> },
            { key: 'taxable_value', header: 'Taxable Value', render: (r) => formatINR(r.taxable_value) },
            { key: 'cgst', header: 'CGST', render: (r) => formatINR(r.cgst) },
            { key: 'sgst', header: 'SGST', render: (r) => formatINR(r.sgst) },
            { key: 'igst', header: 'IGST', render: (r) => formatINR(r.igst) },
            { key: 'total_tax', header: 'Total Tax', render: (r) => <span className="font-bold">{formatINR(r.total_tax)}</span> },
          ]}
        />
      </Card>
    </div>
  );
}
