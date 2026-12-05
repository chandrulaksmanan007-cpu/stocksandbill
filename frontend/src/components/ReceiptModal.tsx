import { Printer } from 'lucide-react';
import Modal from './ui/Modal';
import Button from './ui/Button';
import { formatINR } from '../utils/currency';
import { useTenantConfig } from '../context/TenantConfigContext';
import type { Sale } from '../types/models';

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  sale: Sale | null;
  storeName?: string;
  storeAddress?: string;
  gstin?: string;
}

export default function ReceiptModal({
  isOpen,
  onClose,
  sale,
  storeName,
  storeAddress,
  gstin,
}: ReceiptModalProps) {
  const { tenantInfo } = useTenantConfig();
  if (!sale) return null;

  const displayStore = storeName || tenantInfo?.name || 'Demo Retail Store';
  const displayAddress = storeAddress || tenantInfo?.address || '123 MG Road, Bengaluru';
  const displayGstin = gstin || tenantInfo?.gstin || '29ABCDE1234F1Z5';

  const handlePrint = () => {
    window.print();
  };

  const totalCGST = sale.line_items?.reduce((sum, item) => sum + Number(item.cgst), 0) ?? 0;
  const totalSGST = sale.line_items?.reduce((sum, item) => sum + Number(item.sgst), 0) ?? 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Tax Invoice / Receipt"
      size="md"
      footer={
        <div className="flex gap-3">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button variant="primary" onClick={handlePrint}>
            <Printer className="w-4 h-4" />
            Print Receipt
          </Button>
        </div>
      }
    >
      <div className="receipt-content text-sm space-y-4">
        <div className="text-center border-b border-dashed border-gray-300 pb-3">
          <h3 className="text-lg font-bold text-gray-900">{displayStore}</h3>
          <p className="text-gray-600 text-xs">{displayAddress}</p>
          <p className="text-gray-600 text-xs">GSTIN: {displayGstin}</p>
        </div>

        <div className="flex justify-between text-xs text-gray-600">
          <span>Invoice: <strong className="text-gray-900">{sale.invoice_number}</strong></span>
          <span>{sale.completed_at ? new Date(sale.completed_at).toLocaleString('en-IN') : ''}</span>
        </div>
        {sale.staff_name && (
          <div className="text-xs text-gray-600">
            Billed By: <strong className="text-gray-900">{sale.staff_name}</strong>
          </div>
        )}

        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-gray-300 text-gray-600">
              <th className="text-left py-1.5">Item</th>
              <th className="text-left py-1.5">HSN</th>
              <th className="text-right py-1.5">Qty</th>
              <th className="text-right py-1.5">Rate</th>
              <th className="text-right py-1.5">Tax</th>
              <th className="text-right py-1.5">Amount</th>
            </tr>
          </thead>
          <tbody>
            {sale.line_items?.map((item) => (
              <tr key={item.id} className="border-b border-gray-100">
                <td className="py-1.5 text-gray-900">{item.product?.name ?? `Product #${item.product_id}`}</td>
                <td className="py-1.5 text-gray-500">{item.hsn_code || '-'}</td>
                <td className="text-right py-1.5">{item.qty}</td>
                <td className="text-right py-1.5">{formatINR(item.unit_price)}</td>
                <td className="text-right py-1.5">{formatINR(item.tax_amount)}</td>
                <td className="text-right py-1.5 font-medium">{formatINR(item.line_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="border-t border-dashed border-gray-300 pt-2 space-y-1 text-xs">
          <div className="flex justify-between">
            <span>Subtotal (Taxable)</span>
            <span>{formatINR(sale.subtotal)}</span>
          </div>
          <div className="flex justify-between text-gray-500">
            <span>CGST</span>
            <span>{formatINR(totalCGST)}</span>
          </div>
          <div className="flex justify-between text-gray-500">
            <span>SGST</span>
            <span>{formatINR(totalSGST)}</span>
          </div>
          {Number(sale.discount_total) > 0 && (
            <div className="flex justify-between text-emerald-600">
              <span>Discount</span>
              <span>-{formatINR(sale.discount_total)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-sm border-t border-gray-300 pt-1.5 text-gray-900">
            <span>Grand Total</span>
            <span>{formatINR(sale.grand_total)}</span>
          </div>
        </div>

        <div className="text-center text-xs text-gray-500 border-t border-dashed border-gray-300 pt-2">
          <p>Payment Mode: <strong className="text-gray-800">{sale.payment_method.toUpperCase()}</strong></p>
          <p className="mt-1">Thank you for shopping with us!</p>
        </div>
      </div>
    </Modal>
  );
}
