/**
 * Settings Service — centralizes home/settings Firestore operations.
 */
import { db } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

export async function getHomeSettings() {
  const snap = await getDoc(doc(db, 'config', 'home'));
  return snap.exists() ? snap.data() : null;
}

export async function saveHomeSettings(data) {
  await setDoc(doc(db, 'config', 'home'), data, { merge: true });
}

export async function getSiteSettings() {
  const snap = await getDoc(doc(db, 'config', 'site'));
  return snap.exists() ? snap.data() : null;
}

export async function saveSiteSettings(data) {
  await setDoc(doc(db, 'config', 'site'), data, { merge: true });
}
