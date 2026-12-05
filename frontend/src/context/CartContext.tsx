import React, { createContext, useContext } from 'react';
import { useCart } from '../hooks/useCart';
import type { CartItem } from '../hooks/useCart';
import type { Product, Variant } from '../types/models';

interface CartContextType {
  items: CartItem[];
  setItems: React.Dispatch<React.SetStateAction<CartItem[]>>;
  addItem: (product: Product, qty?: number, variant?: Variant) => void;
  removeItem: (index: number) => void;
  updateQty: (index: number, qty: number) => void;
  applyDiscount: (index: number, discount: number) => void;
  clearCart: () => void;
  cartTotal: number;
  cartTaxTotal: number;
  cartGrandTotal: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const cart = useCart();

  return (
    <CartContext.Provider value={cart}>
      {children}
    </CartContext.Provider>
  );
}

export function useCartContext(): CartContextType {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCartContext must be used within CartProvider');
  return context;
}
