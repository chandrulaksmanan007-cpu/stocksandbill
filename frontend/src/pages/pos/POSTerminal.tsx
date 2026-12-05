import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Grid, List, PauseCircle, RotateCcw, Trash2, Banknote, CreditCard, Smartphone, Split, ScanBarcode,
} from 'lucide-react';
import ProductSearchBar from '../../components/ProductSearchBar';
import CartPanel from '../../components/CartPanel';
import ReceiptModal from '../../components/ReceiptModal';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Input from '../../components/ui/Input';
import Spinner from '../../components/ui/Spinner';
import { useCartContext } from '../../context/CartContext';
import { useShift } from '../../hooks/useShift';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { getProducts, getCategories, searchByBarcode } from '../../services/catalog.api';
import { getStaff, type StaffMember } from '../../services/admin.api';
import * as posApi from '../../services/pos.api';
import { extractErrorMessage } from '../../services/api';
import { formatINR } from '../../utils/currency';
import { POS_SHORTCUT_KEYS } from '../../utils/shortcuts';
import type { Product, Category, Sale, PaymentMethod } from '../../types/models';

export default function POSTerminal() {
  const { items, addItem, clearCart, cartGrandTotal } = useCartContext();
  const { activeShift } = useShift();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<number | 'all'>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Payment Modal
  const [showPayment, setShowPayment] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [cashTendered, setCashTendered] = useState('');
  const [cardRef, setCardRef] = useState('');
  const [upiRef, setUpiRef] = useState('');
  const [splitCash, setSplitCash] = useState('');
  const [splitUpi, setSplitUpi] = useState('');
  const [checkingOut, setCheckingOut] = useState(false);

  // Hold / Recall Modals
  const [showHoldModal, setShowHoldModal] = useState(false);
  const [holdNote, setHoldNote] = useState('');
  const [showRecallModal, setShowRecallModal] = useState(false);
  const [heldSales, setHeldSales] = useState<Sale[]>([]);

  // Receipt Modal
  const [completedSale, setCompletedSale] = useState<Sale | null>(null);

  // Barcode Scanner Modal
  const [showScanner, setShowScanner] = useState(false);
  const [manualBarcode, setManualBarcode] = useState('');

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [prods, cats, staff] = await Promise.all([
        getProducts(),
        getCategories(),
        getStaff().catch(() => [] as StaffMember[]),
      ]);
      setProducts(prods);
      setCategories(cats);
      setStaffList(staff);
      if (staff.length > 0) {
        setSelectedStaffId((prev) => prev || String(staff[0].id));
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load products'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const filteredProducts = useMemo(() => {
    if (selectedCategory === 'all') return products;
    return products.filter((p) => p.category_id === selectedCategory);
  }, [products, selectedCategory]);

  const openPaymentModal = useCallback(() => {
    if (items.length === 0) return;
    setError('');
    setCashTendered(String(Math.ceil(cartGrandTotal)));
    setSplitCash(String(Math.floor(cartGrandTotal / 2)));
    setSplitUpi(String((cartGrandTotal - Math.floor(cartGrandTotal / 2)).toFixed(2)));
    setShowPayment(true);
  }, [items.length, cartGrandTotal]);

  const openRecallModal = useCallback(async () => {
    try {
      const held = await posApi.getHeldSales();
      setHeldSales(held);
      setShowRecallModal(true);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load held sales'));
    }
  }, []);

  const openHoldModal = useCallback(() => {
    if (items.length === 0) return;
    setHoldNote('');
    setShowHoldModal(true);
  }, [items.length]);

  const shortcuts = useMemo(
    () => [
      { key: 'F2', label: 'New Sale', handler: () => clearCart() },
      { key: 'F3', label: 'Hold', handler: openHoldModal },
      { key: 'F4', label: 'Recall', handler: openRecallModal },
      { key: 'F9', label: 'Payment', handler: openPaymentModal },
      { key: 'Escape', label: 'Clear', handler: () => { setShowPayment(false); setShowHoldModal(false); setShowRecallModal(false); } },
    ],
    [clearCart, openHoldModal, openRecallModal, openPaymentModal]
  );

  useKeyboardShortcuts(shortcuts);

  const handleConfirmPayment = async () => {
    if (items.length === 0) return;
    setCheckingOut(true);
    setError('');

    const paymentDetails: Record<string, unknown> = {};
    if (paymentMethod === 'cash') {
      const tendered = Number(cashTendered) || 0;
      if (tendered < cartGrandTotal) {
        setError('Cash tendered is less than Grand Total');
        setCheckingOut(false);
        return;
      }
      paymentDetails.tendered = tendered;
      paymentDetails.change = Number((tendered - cartGrandTotal).toFixed(2));
    } else if (paymentMethod === 'card') {
      paymentDetails.reference = cardRef || 'CARD-TXN';
    } else if (paymentMethod === 'upi') {
      paymentDetails.reference = upiRef || 'UPI-TXN';
    } else if (paymentMethod === 'split') {
      const cashVal = Number(splitCash) || 0;
      const upiVal = Number(splitUpi) || 0;
      if (Math.abs(cashVal + upiVal - cartGrandTotal) > 0.5) {
        setError('Split payment amounts must equal Grand Total');
        setCheckingOut(false);
        return;
      }
      paymentDetails.cash = cashVal;
      paymentDetails.upi = upiVal;
    }

    try {
      const chosenStaff = staffList.find((s) => String(s.id) === selectedStaffId);
      const sale = await posApi.checkout({
        line_items: items.map((item) => ({
          product_id: item.product.id,
          variant_id: item.variant?.id,
          qty: item.qty,
          unit_price: item.unit_price,
          discount_amount: Number((item.discount * item.qty).toFixed(2)),
        })),
        payment_method: paymentMethod,
        payment_details: paymentDetails,
        shift_id: activeShift?.id ?? null,
        staff_id: chosenStaff ? chosenStaff.id : null,
        staff_name: chosenStaff ? chosenStaff.staff_name : null,
      });

      clearCart();
      setShowPayment(false);
      setCompletedSale(sale);
      await loadCatalog(); // refresh stock balances
    } catch (err) {
      setError(extractErrorMessage(err, 'Checkout failed'));
    } finally {
      setCheckingOut(false);
    }
  };

  const handleHoldSale = async () => {
    if (items.length === 0) return;
    try {
      await posApi.holdSale({
        line_items: items.map((item) => ({
          product_id: item.product.id,
          variant_id: item.variant?.id,
          qty: item.qty,
          unit_price: item.unit_price,
          discount_amount: Number((item.discount * item.qty).toFixed(2)),
        })),
        hold_note: holdNote,
      });
      clearCart();
      setShowHoldModal(false);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to hold sale'));
    }
  };

  const handleRecallSale = async (saleId: number) => {
    try {
      const recalled = await posApi.recallSale(saleId);
      clearCart();
      recalled.line_items?.forEach((li) => {
        const prod = products.find((p) => p.id === li.product_id);
        if (prod) {
          addItem(prod, Number(li.qty));
        }
      });
      setShowRecallModal(false);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to recall sale'));
    }
  };

  const changeDue = Math.max(0, (Number(cashTendered) || 0) - cartGrandTotal);

  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col gap-3">
      {error && (
        <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm flex justify-between items-center">
          <span>{error}</span>
          <button onClick={() => setError('')} className="text-xs underline">Dismiss</button>
        </div>
      )}

      <div className="flex-1 flex flex-col lg:flex-row gap-4 min-h-0">
        {/* Left 70% — Catalog & Search */}
        <div className="w-full lg:w-[70%] flex flex-col gap-3 min-w-0 min-h-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="flex-1 min-w-[200px]">
              <ProductSearchBar onSelect={(p) => addItem(p, 1)} />
            </div>
            {staffList.length > 0 && (
              <select
                aria-label="Billed By Staff"
                value={selectedStaffId}
                onChange={(e) => setSelectedStaffId(e.target.value)}
                className="px-3 py-2.5 text-xs font-medium bg-white border border-gray-300 rounded-lg text-gray-700 focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">-- Staff --</option>
                {staffList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.staff_name} ({s.id_number})
                  </option>
                ))}
              </select>
            )}
            <Button variant="outline" size="md" onClick={() => setShowScanner(true)} title="Scan Barcode">
              <ScanBarcode className="w-4 h-4 text-indigo-600" />
              <span className="hidden sm:inline">Scan</span>
            </Button>
            <Button variant="outline" size="md" onClick={openHoldModal} disabled={items.length === 0} title="Hold Sale (F3)">
              <PauseCircle className="w-4 h-4 text-amber-600" />
              Hold
            </Button>
            <Button variant="outline" size="md" onClick={openRecallModal} title="Recall Held Sale (F4)">
              <RotateCcw className="w-4 h-4 text-indigo-600" />
              Recall
            </Button>
            <Button variant="ghost" size="md" onClick={clearCart} disabled={items.length === 0} title="Clear Cart (F2)">
              <Trash2 className="w-4 h-4 text-rose-500" />
            </Button>
            <div className="flex border border-gray-200 rounded-lg bg-white overflow-hidden">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2.5 ${viewMode === 'grid' ? 'bg-indigo-50 text-indigo-600' : 'text-gray-500'}`}
              >
                <Grid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2.5 ${viewMode === 'list' ? 'bg-indigo-50 text-indigo-600' : 'text-gray-500'}`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Category Filter Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                selectedCategory === 'all' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              All Products ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                  selectedCategory === cat.id ? 'bg-indigo-600 text-white' : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Product Grid / List */}
          <div className="flex-1 overflow-y-auto pr-1">
            {loading ? (
              <div className="h-48 flex items-center justify-center">
                <Spinner size="lg" />
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="h-48 flex items-center justify-center bg-white rounded-xl border border-gray-200 text-gray-400 text-sm">
                No products available in this category
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
                {filteredProducts.map((product) => {
                  const stock = product.stock_balance ?? 0;
                  const outOfStock = product.track_inventory && stock <= 0;
                  return (
                    <button
                      key={product.id}
                      disabled={outOfStock}
                      onClick={() => addItem(product, 1)}
                      className="text-left bg-white p-3.5 rounded-xl border border-gray-200 hover:border-indigo-400 hover:shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-1">
                          <h3 className="font-semibold text-gray-900 text-sm line-clamp-2">{product.name}</h3>
                        </div>
                        <p className="text-xs text-gray-400 mt-0.5">{product.sku} • HSN {product.hsn_code || '-'}</p>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                        <span className="text-base font-bold text-indigo-600">{formatINR(product.selling_price)}</span>
                        <Badge variant={stock > 10 ? 'success' : stock > 0 ? 'warning' : 'error'}>
                          {stock} left
                        </Badge>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
                {filteredProducts.map((product) => {
                  const stock = product.stock_balance ?? 0;
                  const outOfStock = product.track_inventory && stock <= 0;
                  return (
                    <button
                      key={product.id}
                      disabled={outOfStock}
                      onClick={() => addItem(product, 1)}
                      className="w-full px-4 py-3 flex items-center justify-between hover:bg-indigo-50/50 text-left disabled:opacity-50"
                    >
                      <div>
                        <p className="text-sm font-semibold text-gray-900">{product.name}</p>
                        <p className="text-xs text-gray-500">SKU: {product.sku} | Barcode: {product.barcode} | {product.tax_slab?.name || 'No Tax'}</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <Badge variant={stock > 10 ? 'success' : stock > 0 ? 'warning' : 'error'}>
                          Stock: {stock}
                        </Badge>
                        <span className="text-sm font-bold text-indigo-600 w-24 text-right">
                          {formatINR(product.selling_price)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right 30% — Cart */}
        <div className="w-full lg:w-[30%] lg:min-w-[300px] rounded-xl overflow-hidden border border-gray-200 shadow-sm">
          <CartPanel onPay={openPaymentModal} />
        </div>
      </div>

      {/* Bottom Shortcut Bar */}
      <div className="bg-gray-900 text-gray-300 px-4 py-2 rounded-lg flex items-center justify-between text-xs">
        <div className="flex items-center gap-4">
          {POS_SHORTCUT_KEYS.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 bg-gray-800 border border-gray-700 rounded text-white font-mono">
                {s.key}
              </kbd>
              <span>{s.label}</span>
            </span>
          ))}
        </div>
        <span>Currency: INR (₹) • GST Inclusive/Exclusive Auto-Calc</span>
      </div>

      {/* Payment Modal */}
      <Modal
        isOpen={showPayment}
        onClose={() => setShowPayment(false)}
        title={`Collect Payment — ${formatINR(cartGrandTotal)}`}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setShowPayment(false)}>Cancel</Button>
            <Button variant="success" loading={checkingOut} onClick={handleConfirmPayment}>
              Complete Sale
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-2">
            {([
              { id: 'cash', label: 'Cash', icon: Banknote },
              { id: 'card', label: 'Card', icon: CreditCard },
              { id: 'upi', label: 'UPI', icon: Smartphone },
              { id: 'split', label: 'Split', icon: Split },
            ] as const).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setPaymentMethod(tab.id)}
                  className={`flex flex-col items-center gap-1 py-3 rounded-lg border text-xs font-semibold ${
                    paymentMethod === tab.id
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {paymentMethod === 'cash' && (
            <div className="space-y-3">
              <Input
                label="Cash Tendered (₹)"
                type="number"
                value={cashTendered}
                onChange={(e) => setCashTendered(e.target.value)}
                autoFocus
              />
              <div className="flex gap-2">
                {[Math.ceil(cartGrandTotal), 500, 1000, 2000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCashTendered(String(amt))}
                    className="px-3 py-1.5 text-xs font-medium bg-gray-100 hover:bg-gray-200 rounded-lg"
                  >
                    {formatINR(amt)}
                  </button>
                ))}
              </div>
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex justify-between items-center">
                <span className="text-sm font-medium text-emerald-800">Change to Return</span>
                <span className="text-lg font-bold text-emerald-700">{formatINR(changeDue)}</span>
              </div>
            </div>
          )}

          {paymentMethod === 'card' && (
            <Input
              label="Card Approval / Last 4 Digits (Optional)"
              value={cardRef}
              onChange={(e) => setCardRef(e.target.value)}
              placeholder="e.g. AUTH-4582"
            />
          )}

          {paymentMethod === 'upi' && (
            <Input
              label="UPI Transaction Reference (Optional)"
              value={upiRef}
              onChange={(e) => setUpiRef(e.target.value)}
              placeholder="e.g. GPay / PhonePe UTR"
            />
          )}

          {paymentMethod === 'split' && (
            <div className="grid grid-cols-2 gap-3">
              <Input label="Cash Amount (₹)" type="number" value={splitCash} onChange={(e) => setSplitCash(e.target.value)} />
              <Input label="UPI / Card Amount (₹)" type="number" value={splitUpi} onChange={(e) => setSplitUpi(e.target.value)} />
            </div>
          )}
        </div>
      </Modal>

      {/* Hold Sale Modal */}
      <Modal
        isOpen={showHoldModal}
        onClose={() => setShowHoldModal(false)}
        title="Hold Current Sale"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setShowHoldModal(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleHoldSale}>Save Hold</Button>
          </>
        }
      >
        <Input
          label="Customer / Reference Note"
          value={holdNote}
          onChange={(e) => setHoldNote(e.target.value)}
          placeholder="e.g. Customer picking up more items"
          autoFocus
        />
      </Modal>

      {/* Recall Held Sales Modal */}
      <Modal
        isOpen={showRecallModal}
        onClose={() => setShowRecallModal(false)}
        title="Recall Held Sales"
        size="md"
      >
        {heldSales.length === 0 ? (
          <p className="text-sm text-gray-500 text-center py-6">No held sales right now.</p>
        ) : (
          <div className="divide-y divide-gray-200">
            {heldSales.map((sale) => (
              <div key={sale.id} className="py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-gray-900">{sale.invoice_number}</p>
                  <p className="text-xs text-gray-500">
                    {sale.line_items?.length ?? 0} item(s) • Note: {String(sale.payment_details?.hold_note || 'None')}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-indigo-600">{formatINR(sale.grand_total)}</span>
                  <Button size="sm" onClick={() => handleRecallSale(sale.id)}>Restore</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Receipt Modal */}
      <ReceiptModal
        isOpen={!!completedSale}
        onClose={() => setCompletedSale(null)}
        sale={completedSale}
      />

      {/* Barcode Scanner Modal (USB / Bluetooth / Manual) */}
      <Modal
        isOpen={showScanner}
        onClose={() => setShowScanner(false)}
        title="Barcode Scanner"
        size="sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!manualBarcode.trim()) return;
            try {
              const prod = await searchByBarcode(manualBarcode.trim());
              addItem(prod, 1);
              setManualBarcode('');
              setShowScanner(false);
            } catch (err) {
              setError(extractErrorMessage(err, `No product found for barcode ${manualBarcode}`));
            }
          }}
          className="space-y-4"
        >
          <p className="text-xs text-gray-500">
            Scan with a USB/Bluetooth barcode gun or type the barcode number below (e.g. <code>8901234567890</code>).
          </p>
          <Input
            label="Barcode"
            value={manualBarcode}
            onChange={(e) => setManualBarcode(e.target.value)}
            placeholder="Scan or enter barcode..."
            autoFocus
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setShowScanner(false)}>Cancel</Button>
            <Button variant="primary" type="submit">Add to Bill</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
