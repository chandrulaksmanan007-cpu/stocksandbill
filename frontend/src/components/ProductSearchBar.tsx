import React, { useState, useEffect, useRef } from 'react';
import { Search } from 'lucide-react';
import { useDebounce } from '../hooks/useDebounce';
import { getProducts, searchByBarcode } from '../services/catalog.api';
import { formatINR } from '../utils/currency';
import type { Product } from '../types/models';

interface ProductSearchBarProps {
  onSelect: (product: Product) => void;
}

export default function ProductSearchBar({ onSelect }: ProductSearchBarProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const debouncedQuery = useDebounce(query, 300);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastInputTime = useRef<number>(0);
  const barcodeBuffer = useRef('');

  // Barcode scanner detection: rapid input within 50ms
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const now = Date.now();
    if (e.key === 'Enter') {
      if (now - lastInputTime.current < 100 && barcodeBuffer.current.length > 3) {
        // Likely a barcode scan
        handleBarcodeScan(barcodeBuffer.current);
        barcodeBuffer.current = '';
        setQuery('');
        return;
      }
      // Regular enter — select first result
      if (results.length > 0) {
        handleSelect(results[0]);
      }
    } else if (e.key.length === 1) {
      if (now - lastInputTime.current < 100) {
        barcodeBuffer.current += e.key;
      } else {
        barcodeBuffer.current = e.key;
      }
      lastInputTime.current = now;
    }
  };

  const handleBarcodeScan = async (barcode: string) => {
    try {
      const product = await searchByBarcode(barcode);
      onSelect(product);
    } catch {
      // Not found — ignore
    }
  };

  useEffect(() => {
    if (!debouncedQuery || debouncedQuery.length < 2) {
      setResults([]);
      setShowDropdown(false);
      return;
    }

    const fetchResults = async () => {
      setLoading(true);
      try {
        const products = await getProducts(debouncedQuery);
        setResults(products);
        setShowDropdown(true);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    };

    fetchResults();
  }, [debouncedQuery]);

  const handleSelect = (product: Product) => {
    onSelect(product);
    setQuery('');
    setResults([]);
    setShowDropdown(false);
    inputRef.current?.focus();
  };

  return (
    <div className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => results.length > 0 && setShowDropdown(true)}
          onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
          placeholder="Search products by name, SKU, or scan barcode..."
          className="w-full pl-10 pr-4 py-3 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          autoFocus
        />
        {loading && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>

      {showDropdown && results.length > 0 && (
        <div className="absolute z-20 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {results.map((product) => (
            <button
              key={product.id}
              className="w-full px-4 py-3 text-left hover:bg-indigo-50 flex items-center justify-between border-b border-gray-100 last:border-b-0"
              onMouseDown={() => handleSelect(product)}
            >
              <div>
                <p className="text-sm font-medium text-gray-900">{product.name}</p>
                <p className="text-xs text-gray-500">SKU: {product.sku} | HSN: {product.hsn_code}</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold text-indigo-600">{formatINR(product.selling_price)}</p>
                {product.stock_balance !== undefined && (
                  <p className={`text-xs ${product.stock_balance > 10 ? 'text-emerald-600' : product.stock_balance > 0 ? 'text-amber-600' : 'text-rose-600'}`}>
                    Stock: {product.stock_balance}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      {showDropdown && results.length === 0 && debouncedQuery.length >= 2 && !loading && (
        <div className="absolute z-20 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg p-4 text-center text-gray-500 text-sm">
          No products found
        </div>
      )}
    </div>
  );
}
