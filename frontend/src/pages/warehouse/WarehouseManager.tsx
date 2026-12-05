import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Search, Pencil, Trash2, Warehouse } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import Table from '../../components/ui/Table';
import Badge from '../../components/ui/Badge';
import Spinner from '../../components/ui/Spinner';
import {
  getWarehouseEntries, createWarehouseEntry, updateWarehouseEntry, deleteWarehouseEntry,
  type WarehouseEntry,
} from '../../services/admin.api';
import { extractErrorMessage } from '../../services/api';

export default function WarehouseManager() {
  const [entries, setEntries] = useState<WarehouseEntry[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<WarehouseEntry | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    what: '',
    where: '',
    whom: '',
    when: '',
    current_stock: '0',
    notes: '',
  });

  const loadEntries = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getWarehouseEntries(search || undefined);
      setEntries(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load warehouse data'));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      what: '',
      where: '',
      whom: '',
      when: new Date().toISOString().slice(0, 16),
      current_stock: '0',
      notes: '',
    });
    setShowModal(true);
  };

  const openEdit = (entry: WarehouseEntry) => {
    setEditing(entry);
    setForm({
      what: entry.what,
      where: entry.where,
      whom: entry.whom,
      when: entry.when ? entry.when.slice(0, 16) : '',
      current_stock: String(entry.current_stock),
      notes: entry.notes || '',
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        what: form.what,
        where: form.where,
        whom: form.whom,
        when: form.when || undefined,
        current_stock: Number(form.current_stock) || 0,
        notes: form.notes,
      };
      if (editing) {
        await updateWarehouseEntry(editing.id, payload);
      } else {
        await createWarehouseEntry(payload);
      }
      setShowModal(false);
      await loadEntries();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save warehouse entry'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this warehouse record?')) return;
    try {
      await deleteWarehouseEntry(id);
      await loadEntries();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete entry'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Warehouse className="w-6 h-6 text-indigo-600" />
          <div>
            <h2 className="text-xl font-bold text-gray-900">Warehouse Management</h2>
            <p className="text-sm text-gray-500">Track What, Where, Whom, When, and Current Stock</p>
          </div>
        </div>
        <Button variant="primary" onClick={openAdd}>
          <Plus className="w-4 h-4" />
          Add Warehouse Entry
        </Button>
      </div>

      {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>}

      <Card padding="md">
        <div className="mb-4 max-w-md">
          <Input
            placeholder="Search by what, where, or whom..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            icon={<Search className="w-4 h-4" />}
          />
        </div>

        {loading ? (
          <div className="py-12"><Spinner size="lg" /></div>
        ) : (
          <Table<WarehouseEntry>
            data={entries}
            rowKey={(w) => w.id}
            emptyMessage="No warehouse entries found"
            columns={[
              { key: 'what', header: 'What (Item)', render: (w) => <span className="font-semibold text-gray-900">{w.what}</span> },
              { key: 'where', header: 'Where (Location)' },
              { key: 'whom', header: 'Whom (Supplier / Handler)' },
              {
                key: 'when',
                header: 'When (Date & Time)',
                render: (w) => (w.when ? new Date(w.when).toLocaleString('en-IN') : '—'),
              },
              {
                key: 'current_stock',
                header: 'Current Stock',
                render: (w) => (
                  <Badge variant={w.current_stock > 10 ? 'success' : w.current_stock > 0 ? 'warning' : 'error'}>
                    {w.current_stock}
                  </Badge>
                ),
              },
              {
                key: 'actions',
                header: 'Actions',
                render: (w) => (
                  <div className="flex items-center gap-1">
                    <button onClick={() => openEdit(w)} className="p-1.5 rounded hover:bg-gray-100 text-indigo-600" title="Edit">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(w.id)} className="p-1.5 rounded hover:bg-gray-100 text-rose-600" title="Delete">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ),
              },
            ]}
          />
        )}
      </Card>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editing ? 'Edit Warehouse Entry' : 'Add Warehouse Entry'}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input label="What (Item / Description)" value={form.what} onChange={(e) => setForm({ ...form, what: e.target.value })} placeholder="e.g. Basmati Rice 25kg Bags" required />
          <Input label="Where (Rack / Godown / Location)" value={form.where} onChange={(e) => setForm({ ...form, where: e.target.value })} placeholder="e.g. Rack A-2, Main Godown" required />
          <Input label="Whom (Supplier / Received By)" value={form.whom} onChange={(e) => setForm({ ...form, whom: e.target.value })} placeholder="e.g. AgroFresh Traders" required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="When (Date & Time)" type="datetime-local" value={form.when} onChange={(e) => setForm({ ...form, when: e.target.value })} />
            <Input label="Current Stock" type="number" step="0.01" value={form.current_stock} onChange={(e) => setForm({ ...form, current_stock: e.target.value })} required />
          </div>
          <Input label="Notes (Optional)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <div className="flex justify-end gap-2 pt-3 border-t border-gray-200">
            <Button variant="outline" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={saving}>Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
