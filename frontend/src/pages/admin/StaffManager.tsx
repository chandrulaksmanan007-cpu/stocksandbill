import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2, Users } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Modal from '../../components/ui/Modal';
import Table from '../../components/ui/Table';
import Badge from '../../components/ui/Badge';
import Spinner from '../../components/ui/Spinner';
import {
  getStaff, createStaff, updateStaff, deleteStaff, type StaffMember,
} from '../../services/admin.api';
import { extractErrorMessage } from '../../services/api';

export default function StaffManager() {
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    staff_name: '',
    id_number: '',
    phone_number: '',
    role: 'cashier',
  });

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getStaff(true);
      setStaffList(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load staff'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const openAdd = () => {
    setEditing(null);
    setForm({ staff_name: '', id_number: '', phone_number: '', role: 'cashier' });
    setShowModal(true);
  };

  const openEdit = (s: StaffMember) => {
    setEditing(s);
    setForm({
      staff_name: s.staff_name,
      id_number: s.id_number,
      phone_number: s.phone_number,
      role: s.role,
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing) {
        await updateStaff(editing.id, form);
      } else {
        await createStaff(form);
      }
      setShowModal(false);
      await loadStaff();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save staff member'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (id: number) => {
    if (!window.confirm('Deactivate this staff member?')) return;
    try {
      await deleteStaff(id);
      await loadStaff();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to deactivate staff'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Users className="w-6 h-6 text-indigo-600" />
          <div>
            <h2 className="text-xl font-bold text-gray-900">Staff Directory</h2>
            <p className="text-sm text-gray-500">Manage Staff Name, ID Number, and Phone Number for POS billing</p>
          </div>
        </div>
        <Button variant="primary" onClick={openAdd}>
          <Plus className="w-4 h-4" />
          Add Staff Member
        </Button>
      </div>

      {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>}

      <Card padding="none">
        {loading ? (
          <div className="py-12"><Spinner size="lg" /></div>
        ) : (
          <Table<StaffMember>
            data={staffList}
            rowKey={(s) => s.id}
            emptyMessage="No staff members added yet"
            columns={[
              { key: 'staff_name', header: 'Staff Name', render: (s) => <span className="font-semibold text-gray-900">{s.staff_name}</span> },
              { key: 'id_number', header: 'ID Number', render: (s) => <span className="font-mono text-indigo-600">{s.id_number}</span> },
              { key: 'phone_number', header: 'Phone Number' },
              { key: 'role', header: 'Role', render: (s) => <Badge variant="info">{s.role.toUpperCase()}</Badge> },
              {
                key: 'is_active',
                header: 'Status',
                render: (s) => <Badge variant={s.is_active ? 'success' : 'neutral'}>{s.is_active ? 'Active' : 'Inactive'}</Badge>,
              },
              {
                key: 'actions',
                header: 'Actions',
                render: (s) => (
                  <div className="flex items-center gap-1">
                    <button onClick={() => openEdit(s)} className="p-1.5 rounded hover:bg-gray-100 text-indigo-600" title="Edit">
                      <Pencil className="w-4 h-4" />
                    </button>
                    {s.is_active && (
                      <button onClick={() => handleDeactivate(s.id)} className="p-1.5 rounded hover:bg-gray-100 text-rose-600" title="Deactivate">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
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
        title={editing ? 'Edit Staff Member' : 'Add Staff Member'}
        size="sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input label="Staff Name" value={form.staff_name} onChange={(e) => setForm({ ...form, staff_name: e.target.value })} placeholder="e.g. Arjun Kumar" required />
          <Input label="ID Number" value={form.id_number} onChange={(e) => setForm({ ...form, id_number: e.target.value })} placeholder="e.g. STF-003" required />
          <Input label="Phone Number" value={form.phone_number} onChange={(e) => setForm({ ...form, phone_number: e.target.value })} placeholder="+91 9876543210" required />
          <Select
            label="Role"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            options={[
              { value: 'cashier', label: 'Cashier' },
              { value: 'manager', label: 'Manager' },
            ]}
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-gray-200">
            <Button variant="outline" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={saving}>Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
