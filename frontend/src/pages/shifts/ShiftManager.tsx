import React, { useState, useEffect, useCallback } from 'react';
import { Clock, ArrowDownCircle, ArrowUpCircle, CheckCircle, AlertTriangle } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import Badge from '../../components/ui/Badge';
import Table from '../../components/ui/Table';
import { useShift } from '../../hooks/useShift';
import { getShifts } from '../../services/shift.api';
import { getShiftSummary } from '../../services/reports.api';
import type { ShiftSummaryData } from '../../services/reports.api';
import { formatINR } from '../../utils/currency';
import { extractErrorMessage } from '../../services/api';
import type { Shift } from '../../types/models';

const DENOMINATIONS = [2000, 500, 200, 100, 50, 20, 10, 5, 2, 1];

export default function ShiftManager() {
  const { activeShift, isShiftOpen, openShift, closeShift, addCashMovement, loading } = useShift();
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [activeSummary, setActiveSummary] = useState<ShiftSummaryData | null>(null);
  const [error, setError] = useState('');

  // Open Register state
  const [openingBalance, setOpeningBalance] = useState('1000');
  const [openDenoms, setOpenDenoms] = useState<Record<string, number>>({});
  const [useOpenDenoms, setUseOpenDenoms] = useState(false);

  // Cash Movement Modal
  const [movementType, setMovementType] = useState<'cash_in' | 'cash_out' | null>(null);
  const [movementAmount, setMovementAmount] = useState('');
  const [movementReason, setMovementReason] = useState('');

  // Close Register Modal
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closeDenoms, setCloseDenoms] = useState<Record<string, number>>({});
  const [closingBalance, setClosingBalance] = useState('');
  const [closingNotes, setClosingNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadShifts = useCallback(async () => {
    try {
      const data = await getShifts();
      setShifts(data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadShifts();
  }, [loadShifts]);

  useEffect(() => {
    if (activeShift?.id) {
      getShiftSummary(activeShift.id).then(setActiveSummary).catch(() => {});
    } else {
      setActiveSummary(null);
    }
  }, [activeShift]);

  const sumDenoms = (map: Record<string, number>) =>
    DENOMINATIONS.reduce((acc, d) => acc + d * (map[String(d)] || 0), 0);

  const handleOpenDenomChange = (denom: number, count: string) => {
    const next = { ...openDenoms, [String(denom)]: Math.max(0, parseInt(count || '0', 10) || 0) };
    setOpenDenoms(next);
    setOpeningBalance(String(sumDenoms(next)));
  };

  const handleCloseDenomChange = (denom: number, count: string) => {
    const next = { ...closeDenoms, [String(denom)]: Math.max(0, parseInt(count || '0', 10) || 0) };
    setCloseDenoms(next);
    setClosingBalance(String(sumDenoms(next)));
  };

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await openShift(Number(openingBalance) || 0);
      await loadShifts();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to open shift'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movementType) return;
    setSubmitting(true);
    setError('');
    try {
      await addCashMovement(movementType, Number(movementAmount) || 0, movementReason);
      setMovementType(null);
      setMovementAmount('');
      setMovementReason('');
      if (activeShift?.id) {
        getShiftSummary(activeShift.id).then(setActiveSummary);
      }
      await loadShifts();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to record cash movement'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseShift = async () => {
    setSubmitting(true);
    setError('');
    try {
      await closeShift(Number(closingBalance) || 0, closeDenoms, closingNotes);
      setShowCloseModal(false);
      await loadShifts();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to close shift'));
    } finally {
      setSubmitting(false);
    }
  };

  const expectedBalance = activeSummary?.expected_balance ?? activeShift?.opening_balance ?? 0;
  const liveVariance = (Number(closingBalance) || 0) - expectedBalance;

  if (loading) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Shift & Cash Drawer Management</h2>
          <p className="text-sm text-gray-500">Track register opening, petty cash movements, and closing reconciliation</p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
      )}

      {!isShiftOpen ? (
        <Card header="Open Cash Register" padding="lg">
          <form onSubmit={handleOpenShift} className="space-y-4 max-w-2xl">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-600">Enter the starting cash float in the register drawer.</p>
              <button
                type="button"
                onClick={() => setUseOpenDenoms(!useOpenDenoms)}
                className="text-xs font-medium text-indigo-600 hover:underline"
              >
                {useOpenDenoms ? 'Hide Denomination Counter' : 'Use Denomination Counter'}
              </button>
            </div>

            {useOpenDenoms && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-3 bg-gray-50 rounded-lg border border-gray-200">
                {DENOMINATIONS.map((d) => (
                  <Input
                    key={d}
                    label={`₹${d}`}
                    type="number"
                    min="0"
                    value={openDenoms[String(d)] ?? ''}
                    onChange={(e) => handleOpenDenomChange(d, e.target.value)}
                    placeholder="0"
                  />
                ))}
              </div>
            )}

            <div className="flex items-end gap-4">
              <div className="flex-1">
                <Input
                  label="Opening Balance (₹)"
                  type="number"
                  step="0.01"
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" variant="success" size="lg" loading={submitting}>
                <Clock className="w-4 h-4" />
                Open Register
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card padding="md">
              <p className="text-xs text-gray-500">Opening Balance</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{formatINR(activeShift?.opening_balance ?? 0)}</p>
            </Card>
            <Card padding="md">
              <p className="text-xs text-gray-500">Cash Sales ({activeSummary?.transaction_count ?? 0} txns)</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{formatINR(activeSummary?.cash_sales ?? 0)}</p>
            </Card>
            <Card padding="md">
              <p className="text-xs text-gray-500">Expected Cash in Drawer</p>
              <p className="text-2xl font-bold text-indigo-600 mt-1">{formatINR(expectedBalance)}</p>
            </Card>
            <Card padding="md">
              <p className="text-xs text-gray-500">Actions</p>
              <div className="flex gap-2 mt-2">
                <Button size="sm" variant="outline" onClick={() => setMovementType('cash_in')}>
                  <ArrowDownCircle className="w-3.5 h-3.5 text-emerald-600" /> Cash In
                </Button>
                <Button size="sm" variant="outline" onClick={() => setMovementType('cash_out')}>
                  <ArrowUpCircle className="w-3.5 h-3.5 text-rose-600" /> Cash Out
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    setClosingBalance(String(expectedBalance));
                    setShowCloseModal(true);
                  }}
                >
                  Close Shift
                </Button>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Shift History Table */}
      <Card header="Shift History" padding="none">
        <Table<Shift>
          data={shifts}
          rowKey={(s) => s.id}
          emptyMessage="No shifts recorded yet"
          columns={[
            { key: 'id', header: 'Shift #', render: (s) => `#${s.id}` },
            {
              key: 'status',
              header: 'Status',
              render: (s) => <Badge variant={s.status === 'open' ? 'success' : 'neutral'}>{s.status.toUpperCase()}</Badge>,
            },
            { key: 'opened_at', header: 'Opened', render: (s) => new Date(s.opened_at).toLocaleString('en-IN') },
            { key: 'closed_at', header: 'Closed', render: (s) => (s.closed_at ? new Date(s.closed_at).toLocaleString('en-IN') : '—') },
            { key: 'opening_balance', header: 'Opening', render: (s) => formatINR(s.opening_balance) },
            { key: 'expected_balance', header: 'Expected', render: (s) => (s.expected_balance !== null ? formatINR(s.expected_balance) : '—') },
            { key: 'closing_balance', header: 'Actual', render: (s) => (s.closing_balance !== null ? formatINR(s.closing_balance) : '—') },
            {
              key: 'variance',
              header: 'Variance',
              render: (s) =>
                s.variance !== null ? (
                  <Badge variant={Math.abs(s.variance) < 0.01 ? 'success' : 'error'}>
                    {formatINR(s.variance)}
                  </Badge>
                ) : (
                  '—'
                ),
            },
          ]}
        />
      </Card>

      {/* Cash Movement Modal */}
      <Modal
        isOpen={!!movementType}
        onClose={() => setMovementType(null)}
        title={movementType === 'cash_in' ? 'Record Cash In' : 'Record Cash Out'}
        size="sm"
      >
        <form onSubmit={handleAddMovement} className="space-y-4">
          <Input
            label="Amount (₹)"
            type="number"
            step="0.01"
            value={movementAmount}
            onChange={(e) => setMovementAmount(e.target.value)}
            required
            autoFocus
          />
          <Input
            label="Reason"
            value={movementReason}
            onChange={(e) => setMovementReason(e.target.value)}
            placeholder="e.g. Petty cash / Courier charges"
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setMovementType(null)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={submitting}>Save</Button>
          </div>
        </form>
      </Modal>

      {/* Close Shift Modal */}
      <Modal
        isOpen={showCloseModal}
        onClose={() => setShowCloseModal(false)}
        title="Close Register & Reconcile"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setShowCloseModal(false)}>Cancel</Button>
            <Button variant="danger" loading={submitting} onClick={handleCloseShift}>
              Confirm Close Shift
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {DENOMINATIONS.map((d) => (
              <Input
                key={d}
                label={`₹${d} notes`}
                type="number"
                min="0"
                value={closeDenoms[String(d)] ?? ''}
                onChange={(e) => handleCloseDenomChange(d, e.target.value)}
                placeholder="0"
              />
            ))}
          </div>

          <Input
            label="Actual Cash Counted (₹)"
            type="number"
            step="0.01"
            value={closingBalance}
            onChange={(e) => setClosingBalance(e.target.value)}
          />

          <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-gray-50 border border-gray-200 text-sm">
            <div>
              <p className="text-xs text-gray-500">Expected</p>
              <p className="font-bold text-gray-900">{formatINR(expectedBalance)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Actual</p>
              <p className="font-bold text-gray-900">{formatINR(Number(closingBalance) || 0)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Variance</p>
              <p className={`font-bold flex items-center gap-1 ${Math.abs(liveVariance) < 0.01 ? 'text-emerald-600' : 'text-rose-600'}`}>
                {Math.abs(liveVariance) < 0.01 ? <CheckCircle className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                {formatINR(liveVariance)}
              </p>
            </div>
          </div>

          <Input
            label="Closing Notes (Optional)"
            value={closingNotes}
            onChange={(e) => setClosingNotes(e.target.value)}
            placeholder="Any discrepancies or handover notes"
          />
        </div>
      </Modal>
    </div>
  );
}
