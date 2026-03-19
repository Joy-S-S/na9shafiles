import { useState, useEffect } from 'react';
import { db } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';
import s from '../styles/Footer.module.css';

export default function Footer() {
  const [settings, setSettings] = useState({
    facebook: 'https://www.facebook.com/profile.php?id=61579164151735',
    instagram: 'https://www.instagram.com/na9shha/',
    whatsapp: '',
    tiktok: ''
  });

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'global'));
        if (snap.exists()) {
          const data = snap.data();
          setSettings(prev => ({
            ...prev,
            facebook: data.facebook || prev.facebook,
            instagram: data.instagram || prev.instagram,
            whatsapp: data.whatsapp || prev.whatsapp,
            tiktok: data.tiktok || prev.tiktok
          }));
        }
      } catch (err) {
        console.error('Error fetching footer settings:', err);
      }
    };
    fetchSettings();
  }, []);
  return (
    <footer className={s.footer}>
      <div className="container">
        <div className={s.row}>
          <span className={s.copy}>&copy; 2026 نقشة. جميع الحقوق محفوظة.</span>
          <div className={s.socialLinks}>
            {settings.facebook && (
              <a href={settings.facebook} target="_blank" rel="noopener noreferrer" className={s.socialBtn}>
                <i className="fab fa-facebook-f" />
              </a>
            )}
            {settings.instagram && (
              <a href={settings.instagram} target="_blank" rel="noopener noreferrer" className={s.socialBtn}>
                <i className="fab fa-instagram" />
              </a>
            )}
            {settings.tiktok && (
              <a href={settings.tiktok} target="_blank" rel="noopener noreferrer" className={s.socialBtn}>
                <i className="fab fa-tiktok" />
              </a>
            )}
            {settings.whatsapp && (
              <a href={`https://wa.me/${settings.whatsapp}`} target="_blank" rel="noopener noreferrer" className={s.socialBtn}>
                <i className="fab fa-whatsapp" />
              </a>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
