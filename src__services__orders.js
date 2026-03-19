/**
 * Orders Service — centralizes all Firestore order operations.
 */
import { db } from '../firebase';
import { collection, getDocs, getDoc, addDoc, updateDoc, deleteDoc, doc, query, where, orderBy, serverTimestamp } from 'firebase/firestore';

const COLLECTION = 'orders';

export async function fetchOrders() {
  const q = query(collection(db, COLLECTION), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ docId: d.id, ...d.data() }));
}

export async function createOrder(orderData) {
  const docRef = await addDoc(collection(db, COLLECTION), {
    ...orderData,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateOrderStatus(docId, status) {
  await updateDoc(doc(db, COLLECTION, docId), { status });
}

export async function deleteOrder(docId) {
  await deleteDoc(doc(db, COLLECTION, docId));
}

export async function getOrderById(orderId) {
  const snap = await getDoc(doc(db, COLLECTION, orderId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

export async function getOrdersByPhone(phone) {
  const q = query(collection(db, COLLECTION), where('customer.phone', '==', phone));
  const snap = await getDocs(q);
  const results = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  results.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  return results;
}

export async function getOrdersByUserEmail(email) {
  const q = query(collection(db, COLLECTION), where('customer.email', '==', email));
  const snap = await getDocs(q);
  const results = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  results.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  return results;
}
