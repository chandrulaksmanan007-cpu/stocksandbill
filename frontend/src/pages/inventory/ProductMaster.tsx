import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, Search, Pencil, Trash2 } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Modal from '../../components/ui/Modal';
import Badge from '../../components/ui/Badge';
import Table from '../../components/ui/Table';
import Spinner from '../../components/ui/Spinner';
import {
  getProducts, getCategories, getTaxSlabs, createProduct, updateProduct, deleteProduct,
} from '../../services/catalog.api';
import { extractErrorMessage } from '../../services/api';
import { formatINR } from '../../utils/currency';
import type { Product, Category, TaxSlab } from '../../types/models';

export default function ProductMaster() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [taxSlabs, setTaxSlabs] = useState<TaxSlab[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Form Modal
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    sku: '',
    barcode: '',
    hsn_code: '',
    category_id: '',
    tax_slab_id: '',
    mrp: '',
    selling_price: '',
    opening_stock: '',
    track_inventory: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prods, cats, slabs] = await Promise.all([getProducts(), getCategories(), getTaxSlabs()]);
      setProducts(prods);
      setCategories(cats);
      setTaxSlabs(slabs);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load catalog'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchesCat = !categoryFilter || p.category_id === Number(categoryFilter);
      const q = search.toLowerCase();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        (p.barcode && p.barcode.toLowerCase().includes(q));
      return matchesCat && matchesSearch;
    });
  }, [products, search, categoryFilter]);

  const openCreateModal = () => {
    setEditing(null);
    setForm({
      name: '',
      sku: '',
      barcode: '',
      hsn_code: '',
      category_id: categories[0] ? String(categories[0].id) : '',
      tax_slab_id: taxSlabs[0] ? String(taxSlabs[0].id) : '',
      mrp: '',
      selling_price: '',
      opening_stock: '10',
      track_inventory: true,
    });
    setShowModal(true);
  };

  const openEditModal = (product: Product) => {
    setEditing(product);
    setForm({
      name: product.name,
      sku: product.sku || '',
      barcode: product.barcode || '',
      hsn_code: product.hsn_code || '',
      category_id: product.category_id ? String(product.category_id) : '',
      tax_slab_id: product.tax_slab_id ? String(product.tax_slab_id) : '',
      mrp: String(product.mrp),
      selling_price: String(product.selling_price),
      opening_stock: '',
      track_inventory: product.track_inventory,
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload: Record<string, unknown> = {
        name: form.name,
        sku: form.sku || null,
        barcode: form.barcode || null,
        hsn_code: form.hsn_code || null,
        category_id: form.category_id ? Number(form.category_id) : null,
        tax_slab_id: form.tax_slab_id ? Number(form.tax_slab_id) : null,
        mrp: Number(form.mrp) || 0,
        selling_price: Number(form.selling_price) || 0,
        track_inventory: form.track_inventory,
      };
      if (editing) {
        await updateProduct(editing.id, payload);
      } else {
        if (form.opening_stock) {
          payload.opening_stock = Number(form.opening_stock) || 0;
        }
        await createProduct(payload);
      }
      setShowModal(false);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save product'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Deactivate this product?')) return;
    try {
      await deleteProduct(id);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete product'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Product Master</h2>
          <p className="text-sm text-gray-500">Manage SKUs, barcodes, HSN codes, GST slabs, and MRP pricing</p>
        </div>
        <Button variant="primary" onClick={openCreateModal}>
          <Plus className="w-4 h-4" />
          Add Product
        </Button>
      </div>

      {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>}

      <Card padding="md">
        <div className="flex flex-wrap gap-3 mb-4">
          <div className="flex-1 min-w-[240px]">
            <Input
              placeholder="Search by name, SKU, or barcode..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              icon={<Search className="w-4 h-4" />}
            />
          </div>
          <div className="w-56">
            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              placeholder="All Categories"
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
            />
          </div>
        </div>

        {loading ? (
          <div className="py-12">
            <Spinner size="lg" />
          </div>
        ) : (
          <Table<Product>
            data={filtered}
            rowKey={(p) => p.id}
            emptyMessage="No products found"
            columns={[
              {
                key: 'name',
                header: 'Product',
                render: (p) => (
                  <div>
                    <p className="font-medium text-gray-900">{p.name}</p>
                    <p className="text-xs text-gray-400">{p.category?.name || 'Uncategorized'}</p>
                  </div>
                ),
              },
              { key: 'sku', header: 'SKU', render: (p) => p.sku || '—' },
              { key: 'barcode', header: 'Barcode', render: (p) => p.barcode || '—' },
              { key: 'hsn_code', header: 'HSN', render: (p) => p.hsn_code || '—' },
              { key: 'mrp', header: 'MRP', render: (p) => formatINR(p.mrp) },
              { key: 'selling_price', header: 'Price', render: (p) => <span className="font-semibold">{formatINR(p.selling_price)}</span> },
              { key: 'tax_slab', header: 'GST Slab', render: (p) => p.tax_slab?.name || 'None' },
              {
                key: 'stock_balance',
                header: 'Stock',
                render: (p) => {
                  const s = p.stock_balance ?? 0;
                  return (
                    <Badge variant={s > 10 ? 'success' : s > 0 ? 'warning' : 'error'}>
                      {p.track_inventory ? s : 'Unlimited'}
                    </Badge>
                  );
                },
              },
              {
                key: 'actions',
                header: 'Actions',
                render: (p) => (
                  <div className="flex items-center gap-1">
                    <button onClick={() => openEditModal(p)} className="p-1.5 rounded hover:bg-gray-100 text-indigo-600" title="Edit">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(p.id)} className="p-1.5 rounded hover:bg-gray-100 text-rose-600" title="Deactivate">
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
        title={editing ? `Edit ${editing.name}` : 'Add New Product'}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input label="Product Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <div className="grid grid-cols-3 gap-3">
            <Input label="SKU" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
            <Input label="Barcode" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
            <Input label="HSN Code" value={form.hsn_code} onChange={(e) => setForm({ ...form, hsn_code: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Category"
              value={form.category_id}
              onChange={(e) => setForm({ ...form, category_id: e.target.value })}
              placeholder="Select Category"
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
            />
            <Select
              label="GST Tax Slab"
              value={form.tax_slab_id}
              onChange={(e) => setForm({ ...form, tax_slab_id: e.target.value })}
              placeholder="Select Tax Slab"
              options={taxSlabs.map((t) => ({ value: t.id, label: t.name }))}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label="MRP (₹)" type="number" step="0.01" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} required />
            <Input label="Selling Price (₹)" type="number" step="0.01" value={form.selling_price} onChange={(e) => setForm({ ...form, selling_price: e.target.value })} required />
            {!editing && (
              <Input label="Opening Stock" type="number" step="1" value={form.opening_stock} onChange={(e) => setForm({ ...form, opening_stock: e.target.value })} />
            )}
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.track_inventory}
              onChange={(e) => setForm({ ...form, track_inventory: e.target.checked })}
              className="rounded text-indigo-600"
            />
            Track inventory in stock ledger
          </label>
          <div className="flex justify-end gap-3 pt-3 border-t border-gray-200">
            <Button variant="outline" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={saving}>Save Product</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
