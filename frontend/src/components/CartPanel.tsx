import { Trash2, Minus, Plus } from 'lucide-react';
import { formatINR } from '../utils/currency';
import { useCartContext } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import Button from './ui/Button';

interface CartPanelProps {
  onPay: () => void;
}

export default function CartPanel({ onPay }: CartPanelProps) {
  const { items, removeItem, updateQty, cartTotal, cartTaxTotal, cartGrandTotal } = useCartContext();
  const { t } = useLanguage();

  const totalCGST = items.reduce((sum, item) => sum + item.tax_breakdown.cgst, 0);
  const totalSGST = items.reduce((sum, item) => sum + item.tax_breakdown.sgst, 0);

  return (
    <div className="flex flex-col h-full bg-white border-l border-gray-200">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200">
        <h2 className="font-semibold text-gray-900">{t('pos.currentSale')}</h2>
        <p className="text-sm text-gray-500">{items.length} item{items.length !== 1 ? 's' : ''}</p>
      </div>

      {/* Items list */}
      <div className="flex-1 overflow-y-auto">
        {items.length === 0 ? (
          <div className="flex items-center justify-center h-full text-gray-400 text-sm">
            {t('pos.noItems')}
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {items.map((item, index) => (
              <div key={`${item.product.id}-${item.variant?.id ?? 'base'}-${index}`} className="px-4 py-3">
                <div className="flex items-start justify-between mb-1">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{item.product.name}</p>
                    {item.variant && <p className="text-xs text-gray-500">{item.variant.name}</p>}
                    <p className="text-xs text-gray-400">HSN: {item.product.hsn_code}</p>
                  </div>
                  <button
                    onClick={() => removeItem(index)}
                    className="p-1 text-gray-400 hover:text-rose-500 rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => updateQty(index, item.qty - 1)}
                      disabled={item.qty <= 1}
                      className="p-1 rounded bg-gray-100 hover:bg-gray-200 disabled:opacity-50"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-sm font-medium w-8 text-center">{item.qty}</span>
                    <button
                      onClick={() => updateQty(index, item.qty + 1)}
                      className="p-1 rounded bg-gray-100 hover:bg-gray-200"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-gray-900">{formatINR(item.line_total)}</p>
                    <p className="text-xs text-gray-400">{formatINR(item.unit_price)} × {item.qty}</p>
                  </div>
                </div>

                {item.discount > 0 && (
                  <p className="text-xs text-emerald-600 mt-1">Discount: -{formatINR(item.discount * item.qty)}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Totals */}
      <div className="border-t border-gray-200 px-4 py-3 space-y-1">
        <div className="flex justify-between text-sm text-gray-600">
          <span>{t('pos.subtotal')}</span>
          <span>{formatINR(cartTotal)}</span>
        </div>
        <div className="flex justify-between text-xs text-gray-500">
          <span>CGST</span>
          <span>{formatINR(totalCGST)}</span>
        </div>
        <div className="flex justify-between text-xs text-gray-500">
          <span>SGST</span>
          <span>{formatINR(totalSGST)}</span>
        </div>
        <div className="flex justify-between text-sm text-gray-600">
          <span>{t('pos.taxTotal')}</span>
          <span>{formatINR(cartTaxTotal)}</span>
        </div>
        <div className="flex justify-between text-lg font-bold text-gray-900 pt-2 border-t border-gray-200">
          <span>{t('pos.grandTotal')}</span>
          <span>{formatINR(cartGrandTotal)}</span>
        </div>
      </div>

      {/* Pay button */}
      <div className="p-4 border-t border-gray-200">
        <Button
          variant="success"
          size="lg"
          className="w-full text-lg"
          disabled={items.length === 0}
          onClick={onPay}
        >
          {t('pos.pay')} {formatINR(cartGrandTotal)}
        </Button>
      </div>
    </div>
  );
}
