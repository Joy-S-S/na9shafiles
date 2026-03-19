import { useCart } from '../context/CartContext';
import { Link } from 'react-router-dom';
import { formatPrice } from '../utils/format';
import { useEffect } from 'react';

export default function CartSidebar({ isOpen, onClose }) {
  const { cart, removeItem, updateQuantity, subtotal } = useCart();

  // Prevent scroll when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div 
        onClick={onClose}
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.5)',
          backdropFilter: 'blur(4px)',
          zIndex: 'var(--z-sidebar)',
          animation: 'fadeIn 0.3s ease'
        }} 
      />

      {/* Sidebar */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="عربة التسوق"
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: 'min(400px, 90vw)',
          background: '#fff',
          zIndex: 'calc(var(--z-sidebar) + 1)',
          boxShadow: '-4px 0 20px rgba(0,0,0,0.15)',
          display: 'flex',
          flexDirection: 'column',
          animation: 'slideIn 0.4s cubic-bezier(0.165, 0.84, 0.44, 1)'
        }}>
        <div style={{ padding: '24px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>عربة التسوق ({cart.length})</h2>
          <button onClick={onClose} aria-label="إغلاق عربة التسوق" style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', padding: '4px 8px' }}>&times;</button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
          {cart.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <p className="text-muted">العربة فارغة</p>
              <button onClick={onClose} className="btn btn-outline" style={{ marginTop: 16 }}>استمر في التسوق</button>
            </div>
          ) : (
            cart.map(item => (
              <div key={item.uniqueId} style={{ display: 'flex', gap: 12, marginBottom: 16, paddingBottom: 16, borderBottom: '1px solid var(--border)' }}>
                <img src={item.image?.startsWith('http') ? item.image : `/${item.image}`} alt="" style={{ width: 70, height: 70, objectFit: 'cover', borderRadius: 'var(--radius-sm)' }} />
                <div style={{ flex: 1 }}>
                  <h4 style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: 4 }}>{item.name}</h4>
                  <p className="text-muted" style={{ fontSize: '0.8rem' }}>{item.size} / {item.color}</p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                     <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                       <button onClick={() => updateQuantity(item.uniqueId, item.quantity - 1)} style={{ border: '1px solid #ddd', background: 'none', width: 24, height: 24, borderRadius: 4, cursor: 'pointer' }}>-</button>
                       <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{item.quantity}</span>
                       <button 
                         onClick={() => updateQuantity(item.uniqueId, item.quantity + 1)} 
                         style={{ border: '1px solid #ddd', background: 'none', width: 24, height: 24, borderRadius: 4, cursor: (item.maxStock !== undefined && item.quantity >= item.maxStock) ? 'not-allowed' : 'pointer', opacity: (item.maxStock !== undefined && item.quantity >= item.maxStock) ? 0.4 : 1 }}
                         disabled={item.maxStock !== undefined && item.quantity >= item.maxStock}
                         title={(item.maxStock !== undefined && item.quantity >= item.maxStock) ? 'الحد الأقصى للكمية المتاحة' : ''}
                       >+</button>
                    </div>
                    <span style={{ fontWeight: 700, color: 'var(--primary)' }}>{formatPrice(item.price * item.quantity)}</span>
                  </div>
                </div>
                <button onClick={() => removeItem(item.uniqueId)} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', height: 'fit-content' }}>
                  <i className="fas fa-trash-alt" />
                </button>
              </div>
            ))
          )}
        </div>

        <div style={{ padding: '24px', borderTop: '1px solid var(--border)', background: '#f9f9f9' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
            <span style={{ fontWeight: 600 }}>المجموع</span>
            <span style={{ fontWeight: 800, fontSize: '1.2rem', color: 'var(--primary)' }}>{formatPrice(subtotal)}</span>
          </div>
          <Link to="/checkout" onClick={onClose} className="btn btn-primary btn-lg btn-block" style={{ marginBottom: 12 }}>إتمام الشراء</Link>
          <Link to="/cart" onClick={onClose} className="btn btn-outline btn-block">عرض السلة بالكامل</Link>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideIn { from { transform: translateX(100%); } to { transform: translateX(0); } }
      `}</style>
    </>
  );
}
