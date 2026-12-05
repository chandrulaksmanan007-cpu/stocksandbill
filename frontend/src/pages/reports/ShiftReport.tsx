import { useState, useEffect } from 'react';
import Card from '../../components/ui/Card';
import Select from '../../components/ui/Select';
import Badge from '../../components/ui/Badge';
import Table from '../../components/ui/Table';
import { getShifts } from '../../services/shift.api';
import { getShiftSummary } from '../../services/reports.api';
import type { ShiftSummaryData } from '../../services/reports.api';
import { formatINR } from '../../utils/currency';
import { extractErrorMessage } from '../../services/api';
import type { Shift, CashMovement } from '../../types/models';

export default function ShiftReport() {
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [selectedShiftId, setSelectedShiftId] = useState('');
  const [summary, setSummary] = useState<ShiftSummaryData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getShifts()
      .then((list) => {
        setShifts(list);
        if (list.length > 0) setSelectedShiftId(String(list[0].id));
      })
      .catch((err) => setError(extractErrorMessage(err)));
  }, []);

  useEffect(() => {
    if (!selectedShiftId) return;
    getShiftSummary(Number(selectedShiftId))
      .then(setSummary)
      .catch((err) => setError(extractErrorMessage(err)));
  }, [selectedShiftId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Shift Reconciliation Report</h2>
          <p className="text-sm text-gray-500">Detailed cash drawer audit & payment summary per shift</p>
        </div>
        <div className="w-72">
          <Select
            value={selectedShiftId}
            onChange={(e) => setSelectedShiftId(e.target.value)}
            placeholder="Select Shift"
            options={shifts.map((s) => ({
              value: s.id,
              label: `Shift #${s.id} — ${new Date(s.opened_at).toLocaleDateString('en-IN')} (${s.status})`,
            }))}
          />
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>}

      {!summary ? (
        <Card padding="lg">
          <p className="text-sm text-gray-500 text-center">No shift selected or no shifts recorded yet.</p>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card padding="md">
              <p className="text-xs text-gray-500">Opening Balance</p>
              <p className="text-xl font-bold text-gray-900 mt-1">{formatINR(summary.opening_balance)}</p>
            </Card>
            <Card padding="md">
              <p className="text-xs text-gray-500">Cash Sales</p>
              <p className="text-xl font-bold text-emerald-600 mt-1">{formatINR(summary.cash_sales)}</p>
            </Card>
            <Card padding="md">
              <p className="text-xs text-gray-500">Card + UPI Sales</p>
              <p className="text-xl font-bold text-indigo-600 mt-1">
                {formatINR(summary.card_sales + summary.upi_sales)}
              </p>
            </Card>
            <Card padding="md">
              <p className="text-xs text-gray-500">Drawer Variance</p>
              <div className="mt-1">
                <Badge variant={Math.abs(summary.variance) < 0.01 ? 'success' : 'error'}>
                  {formatINR(summary.variance)}
                </Badge>
              </div>
            </Card>
          </div>

          <Card header="Cash Drawer Reconciliation" padding="md">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-gray-500 block text-xs">Cash In (Pay-ins)</span>
                <span className="font-semibold text-emerald-600">+{formatINR(summary.cash_in)}</span>
              </div>
              <div>
                <span className="text-gray-500 block text-xs">Cash Out (Pay-outs)</span>
                <span className="font-semibold text-rose-600">-{formatINR(summary.cash_out)}</span>
              </div>
              <div>
                <span className="text-gray-500 block text-xs">Expected Balance</span>
                <span className="font-bold text-gray-900">{formatINR(summary.expected_balance)}</span>
              </div>
              <div>
                <span className="text-gray-500 block text-xs">Actual Counted</span>
                <span className="font-bold text-indigo-600">{formatINR(summary.actual_balance)}</span>
              </div>
            </div>
          </Card>

          <Card header="Cash Movements Log" padding="none">
            <Table<CashMovement>
              data={summary.shift.cash_movements ?? []}
              rowKey={(m) => m.id}
              emptyMessage="No cash movements in this shift"
              columns={[
                { key: 'created_at', header: 'Time', render: (m) => new Date(m.created_at).toLocaleString('en-IN') },
                {
                  key: 'type',
                  header: 'Type',
                  render: (m) => (
                    <Badge variant={m.type === 'cash_out' ? 'error' : 'success'}>
                      {m.type.replace('_', ' ').toUpperCase()}
                    </Badge>
                  ),
                },
                { key: 'amount', header: 'Amount', render: (m) => formatINR(m.amount) },
                { key: 'reason', header: 'Reason' },
              ]}
            />
          </Card>
        </>
      )}
    </div>
  );
}
