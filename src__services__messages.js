/**
 * Messages Service — centralizes all Firestore message operations.
 */
import { db } from '../firebase';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, orderBy, serverTimestamp } from 'firebase/firestore';

const COLLECTION = 'messages';

export async function fetchMessages() {
  const q = query(collection(db, COLLECTION), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ docId: d.id, ...d.data() }));
}

export async function sendMessage(data) {
  const docRef = await addDoc(collection(db, COLLECTION), {
    ...data,
    status: 'new',
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateMessageStatus(docId, status) {
  await updateDoc(doc(db, COLLECTION, docId), { status });
}

export async function deleteMessage(docId) {
  await deleteDoc(doc(db, COLLECTION, docId));
}
