import { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, getDocs } from 'firebase/firestore';
import { fetchProducts } from '../services/products';
import { getAllInventory } from '../services/inventory';

// Fallback to local JSON if Firebase isn't configured or fails
async function fetchFromJSON() {
  const res = await fetch('/data/products.json');
  return res.json();
}

export function useProducts() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [inventory, setInventory] = useState({});
  const [colorsRegistry, setColorsRegistry] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let mounted = true;

    async function load() {
      try {
        let pData, iData, cData = [], colorMap = {};
        
        // Try Firestore first
        try {
          const [catSnap, colorSnap, prods, inv] = await Promise.all([
            getDocs(collection(db, 'categories')),
            getDocs(collection(db, 'colors')),
            fetchProducts(),
            getAllInventory()
          ]);

          cData = catSnap.docs.map(d => ({ docId: d.id, ...d.data() }));
          colorSnap.docs.forEach(d => {
            const data = d.data();
            colorMap[data.name || d.id] = data.hex;
          });

          pData = prods;
          iData = inv.reduce((acc, item) => {
            acc[item.id] = item;
            return acc;
          }, {});

          if (!pData.length) throw new Error('No products in Firestore');
        } catch (err) {
          if (import.meta.env.DEV) console.info('Falling back to local data:', err);
          pData = await fetchFromJSON();
          iData = {};
          colorMap = {};
          
          // Generate categories from products if missing
          const uniqueCats = pData.reduce((acc, p) => {
            if (p.category && !acc[p.category]) acc[p.category] = { docId: p.category, name: p.category, image: p.image };
            return acc;
          }, {});
          cData = Object.values(uniqueCats);
        }

        if (mounted) {
          setProducts(pData);
          setCategories(cData);
          setInventory(iData);
          setColorsRegistry(colorMap);
          setLoading(false);
        }
      } catch (err) {
        if (mounted) {
          setError(err.message);
          setLoading(false);
        }
      }
    }

    load();
    return () => { mounted = false; };
  }, []);

  return { products, categories, inventory, colorsRegistry, loading, error };
}
