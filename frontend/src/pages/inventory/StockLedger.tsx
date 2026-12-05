import React, { useState, useEffect, useCallback } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Select from '../../components/ui/Select';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import Badge from '../../components/ui/Badge';
import Table from '../../components/ui/Table';
import { getProducts } from '../../services/catalog.api';
import { getStock, getStockLedger, adjustStock } from '../../services/inventory.api';
import { extractErrorMessage } from '../../services/api';
import type { Product, StockLedgerEntry } from '../../types/models';

export default function StockLedger() {
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [currentStock, setCurrentStock] = useState<number>(0);
  const [entries, setEntries] = useState<StockLedgerEntry[]>([]);
  const [error, setError] = useState('');

  // Adjust modal
  const [showAdjust, setShowAdjust] = useState(false);
  const [adjQty, setAdjQty] = useState('');
  const [adjReason, setAdjReason] = useState('Received');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getProducts()
      .then((prods) => {
        setProducts(prods);
        if (prods.length > 0) setSelectedId(String(prods[0].id));
      })
      .catch((err) => setError(extractErrorMessage(err)));
  }, []);

  const loadLedger = useCallback(async (productId: number) => {
    try {
      const [stockInfo, ledger] = await Promise.all([getStock(productId), getStockLedger(productId)]);
      setCurrentStock(stockInfo.current_stock);
      setEntries(ledger);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load stock ledger'));
    }
  }, []);

  useEffect(() => {
    if (selectedId) {
      loadLedger(Number(selectedId));
    }
  }, [selectedId, loadLedger]);

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    setSaving(true);
    setError('');
    try {
      await adjustStock({
        product_id: Number(selectedId),
        qty: Number(adjQty) || 0,
        reason: adjReason,
      });
      setShowAdjust(false);
      setAdjQty('');
      await loadLedger(Number(selectedId));
    } catch (err) {
      setError(extractErrorMessage(err, 'Stock adjustment failed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Append-Only Stock Ledger</h2>
          <p className="text-sm text-gray-500">Immutable audit trail of every stock movement</p>
        </div>
        <Button variant="primary" disabled={!selectedId} onClick={() => setShowAdjust(true)}>
          <SlidersHorizontal className="w-4 h-4" />
          Adjust Stock
        </Button>
      </div>

      {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card padding="md" className="md:col-span-2">
          <Select
            label="Select Product"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            options={products.map((p) => ({ value: p.id, label: `${p.name} (${p.sku || p.id})` }))}
          />
        </Card>
        <Card padding="md">
          <p className="text-xs text-gray-500">Current Stock On Hand</p>
          <p className="text-3xl font-bold text-indigo-600 mt-1">{currentStock}</p>
        </Card>
      </div>

      <Card header="Ledger Entries" padding="none">
        <Table<StockLedgerEntry>
          data={entries}
          rowKey={(e) => e.id}
          emptyMessage="No ledger entries for this product"
          columns={[
            { key: 'created_at', header: 'Date & Time', render: (e) => new Date(e.created_at).toLocaleString('en-IN') },
            {
              key: 'reference_type',
              header: 'Type',
              render: (e) => (
                <Badge variant={e.reference_type === 'sale' ? 'info' : e.reference_type === 'opening' ? 'success' : 'warning'}>
                  {e.reference_type.toUpperCase()}
                </Badge>
              ),
            },
            {
              key: 'qty_change',
              header: 'Qty Change',
              render: (e) => (
                <span className={`font-semibold ${e.qty_change >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {e.qty_change >= 0 ? `+${e.qty_change}` : e.qty_change}
                </span>
              ),
            },
            { key: 'running_balance', header: 'Running Balance', render: (e) => <span className="font-bold">{e.running_balance}</span> },
            { key: 'reference_id', header: 'Ref #', render: (e) => (e.reference_id ? `#${e.reference_id}` : '—') },
            { key: 'notes', header: 'Notes', render: (e) => e.notes || '—' },
          ]}
        />
      </Card>

      <Modal isOpen={showAdjust} onClose={() => setShowAdjust(false)} title="Manual Stock Adjustment" size="sm">
        <form onSubmit={handleAdjust} className="space-y-4">
          <Input
            label="Quantity Change (use negative for reduction)"
            type="number"
            step="1"
            value={adjQty}
            onChange={(e) => setAdjQty(e.target.value)}
            placeholder="e.g. 20 or -3"
            required
            autoFocus
          />
          <Select
            label="Reason"
            value={adjReason}
            onChange={(e) => setAdjReason(e.target.value)}
            options={[
              { value: 'Received', label: 'Stock Received / Purchase' },
              { value: 'Damaged', label: 'Damaged' },
              { value: 'Miscounted', label: 'Cycle Count / Miscounted' },
              { value: 'Returned', label: 'Customer Returned' },
            ]}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setShowAdjust(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={saving}>Apply Adjustment</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
