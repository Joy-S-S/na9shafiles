import { db } from '../firebase';
import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  increment, 
  collection, 
  query, 
  where, 
  getDocs 
} from 'firebase/firestore';

const COLLECTION = 'inventory';

/**
 * Generates a unique ID for a variant based on category, size, and color.
 */
export function getVariantId(category, size, color) {
  if (!category || !size || !color) return null;
  return `${category}_${size}_${color}`.toLowerCase().replace(/\s+/g, '-');
}

/**
 * Fetches stock for a specific variant.
 */
export async function getVariantStock(category, size, color) {
  const id = getVariantId(category, size, color);
  if (!id) return 0;
  
  const snap = await getDoc(doc(db, COLLECTION, id));
  if (snap.exists()) {
    return snap.data().stock || 0;
  }
  return 0;
}

/**
 * Fetches all inventory items.
 */
export async function getAllInventory() {
  const snap = await getDocs(collection(db, COLLECTION));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

/**
 * Updates or sets stock for a specific variant.
 */
export async function updateVariantStock(category, size, color, stock) {
  const id = getVariantId(category, size, color);
  if (!id) return;

  await setDoc(doc(db, COLLECTION, id), {
    category,
    size,
    color,
    stock,
    updatedAt: new Date()
  }, { merge: true });
}

/**
 * Increments/decrements stock for a variant (non-atomic, use for simple updates).
 * For checkout, use a Transaction instead.
 */
export async function adjustVariantStock(category, size, color, amount) {
  const id = getVariantId(category, size, color);
  if (!id) return;

  await updateDoc(doc(db, COLLECTION, id), {
    stock: increment(amount),
    updatedAt: new Date()
  });
}
