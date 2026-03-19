/**
 * Products Service — centralizes all Firestore product operations.
 * Instead of importing db and calling getDocs directly in components,
 * import from this service.
 */
import { db } from '../firebase';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, orderBy, serverTimestamp, increment } from 'firebase/firestore';

const COLLECTION = 'products';

export async function fetchProducts() {
  const q = query(collection(db, COLLECTION), orderBy('id', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ docId: d.id, ...d.data() }));
}

export async function addProduct(data) {
  const docRef = await addDoc(collection(db, COLLECTION), {
    ...data,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateProduct(docId, data) {
  await updateDoc(doc(db, COLLECTION, docId), data);
}

export async function deleteProduct(docId) {
  await deleteDoc(doc(db, COLLECTION, docId));
}

export async function updateProductStock(docId, decrementBy) {
  // Use negative decrementBy to increment
  await updateDoc(doc(db, COLLECTION, docId), {
    stock: increment(-decrementBy),
  });
}
