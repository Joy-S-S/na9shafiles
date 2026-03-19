import { createContext, useContext, useState, useEffect } from 'react';

const WishlistContext = createContext();

function getInitialWishlist() {
  try {
    const saved = localStorage.getItem('na9sha_wishlist');
    return saved ? JSON.parse(saved) : [];
  } catch { return []; }
}

export function WishlistProvider({ children }) {
  const [wishlist, setWishlist] = useState(getInitialWishlist);

  useEffect(() => {
    localStorage.setItem('na9sha_wishlist', JSON.stringify(wishlist));
  }, [wishlist]);

  const toggleItem = (product) => {
    setWishlist(prev => {
      const exists = prev.some(p => p.id === product.id);
      if (exists) return prev.filter(p => p.id !== product.id);
      return [...prev, { id: product.id, name: product.name, price: product.price, image: product.image }];
    });
  };

  const isWishlisted = (productId) => wishlist.some(p => p.id === productId);

  return (
    <WishlistContext.Provider value={{ wishlist, toggleItem, isWishlisted }}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}
