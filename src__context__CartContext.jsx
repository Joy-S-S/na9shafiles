import { createContext, useContext, useReducer, useEffect, useState } from 'react';
import { getVariantId } from '../services/inventory';

const CartContext = createContext();

function cartReducer(state, action) {
  switch (action.type) {
    case 'ADD_ITEM': {
      const { product, quantity = 1, size = '', color = '' } = action.payload;
      const uniqueId = `${product.id}-${size}-${color}`;
      const variantId = getVariantId(product.category, size, color) || '';
      
      const existing = state.find(item => item.uniqueId === uniqueId);
      const limit = product.maxStock !== undefined ? product.maxStock : Infinity;
      
      if (existing) {
        const newQty = Math.min(existing.quantity + quantity, limit);
        return state.map(item =>
          item.uniqueId === uniqueId
            ? { ...item, quantity: newQty, maxStock: limit, variantId }
            : item
        );
      }

      const initialQty = Math.min(quantity, limit);
      return [...state, { uniqueId, variantId, ...product, quantity: initialQty, maxStock: limit, size, color, category: product.category }];
    }
    case 'REMOVE_ITEM':
      return state.filter(item => item.uniqueId !== action.payload);
    case 'UPDATE_QUANTITY': {
      const { uniqueId, quantity } = action.payload;
      return state.map(item => {
        if (item.uniqueId === uniqueId) {
          const limit = item.maxStock !== undefined ? item.maxStock : Infinity;
          const newQty = Math.max(1, Math.min(quantity, limit));
          return { ...item, quantity: newQty, maxStock: limit };
        }
        return item;
      });
    }
    case 'CLEAR':
      return [];
    case 'SYNC_CART':
      return action.payload || [];
    case 'CLEAN_INVALID':
      // Clear out legacy carts missing variantIds
      return state.filter(item => item.variantId);
    default:
      return state;
  }
}

function getInitialCart() {
  try {
    const saved = localStorage.getItem('na9sha_cart');
    if (!saved) return [];
    
    const parsed = JSON.parse(saved);
    // 24 hour expiration map
    if (parsed.timestamp && (Date.now() - parsed.timestamp > 86400000)) {
      localStorage.removeItem('na9sha_cart');
      return [];
    }
    
    const items = parsed.items || [];
    // Ensure legacy carts missing variantId are purged
    return items.filter(i => i.variantId);
  } catch { return []; }
}

export function CartProvider({ children }) {
  const [cart, dispatch] = useReducer(cartReducer, [], getInitialCart);
  const [isCartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('na9sha_cart', JSON.stringify({
      timestamp: Date.now(),
      items: cart
    }));
  }, [cart]);

  // Tab Sync Logic
  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === 'na9sha_cart') {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed && parsed.items) {
             dispatch({ type: 'SYNC_CART', payload: parsed.items });
          }
        } catch { /* ignore */ }
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const addItem = (product, quantity, size, color) => {
    const limit = product.maxStock !== undefined ? product.maxStock : (product.stock !== undefined ? product.stock : Infinity);
    if (limit <= 0) {
      return; // Safety guard
    }
    dispatch({ type: 'ADD_ITEM', payload: { product, quantity, size, color } });
    setCartOpen(true);
  };

  const removeItem = (uniqueId) =>
    dispatch({ type: 'REMOVE_ITEM', payload: uniqueId });

  const updateQuantity = (uniqueId, quantity) =>
    dispatch({ type: 'UPDATE_QUANTITY', payload: { uniqueId, quantity } });

  const clearCart = () => dispatch({ type: 'CLEAR' });

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <CartContext.Provider value={{ 
      cart, addItem, removeItem, updateQuantity, clearCart, 
      totalItems, subtotal, isCartOpen, setCartOpen 
    }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
