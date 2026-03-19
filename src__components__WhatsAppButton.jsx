import { useState, useEffect } from 'react';
import { db } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';

export default function WhatsAppButton({ phone: initialPhone = '201101062305' }) {
  const [phone, setPhone] = useState(initialPhone);

  useEffect(() => {
    const fetchPhone = async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'global'));
        if (snap.exists() && snap.data().whatsapp) {
          setPhone(snap.data().whatsapp);
        }
      } catch (err) {
        console.error('Error fetching WhatsApp button phone:', err);
      }
    };
    fetchPhone();
  }, [initialPhone]);

  return (
    <a
      href={`https://wa.me/${phone}`}
      target="_blank"
      rel="noopener noreferrer"
      className="whatsapp-btn"
      aria-label="تواصل معنا عبر واتساب"
      title="تواصل معنا عبر واتساب"
    >
      <i className="fab fa-whatsapp" />
    </a>
  );
}

