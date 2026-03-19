import { useState, useEffect, useCallback } from 'react';

export default function AppNotification() {
  const [message, setMessage] = useState('');
  const [visible, setVisible] = useState(false);

  const show = useCallback((msg) => {
    setMessage(msg);
    setVisible(true);
    setTimeout(() => setVisible(false), 3000);
  }, []);

  useEffect(() => {
    window.__na9shaNotify = show;
    return () => { delete window.__na9shaNotify; };
  }, [show]);

  if (!message) return null;

  return (
    <div className={`notification ${visible ? 'show' : ''}`}>
      <i className="fas fa-check-circle" />
      {message}
    </div>
  );
}

// Utility to trigger notification from anywhere
export function notify(message) {
  if (window.__na9shaNotify) window.__na9shaNotify(message);
}
