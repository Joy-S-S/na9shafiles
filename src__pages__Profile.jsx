import { useState, useEffect } from 'react';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import { getOrdersByUserEmail } from '../services/orders';
import { Helmet } from 'react-helmet-async';
import { notify } from '../components/AppNotification';
import { formatPrice } from '../utils/format';

export default function Profile() {
  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((u) => {
      if (u) {
        setUser(u);
        loadOrders(u.email);
      } else {
        navigate('/login');
      }
    });
    return () => unsub();
  }, [navigate]);

  const loadOrders = async (email) => {
    try {
      const data = await getOrdersByUserEmail(email);
      setOrders(data);
    } catch (err) {
      console.error(err);
      notify('فشل تحميل الطلبات');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      notify('تم تسجيل الخروج بنجاح');
      navigate('/');
    } catch (err) {
      console.error(err);
      notify('فشل تسجيل الخروج');
    }
  };

  const getStatusLabel = (status) => {
    const statuses = {
      pending_confirmation: { label: 'قيد التأكيد', color: '#f39c12' },
      pending_payment_review: { label: 'مراجعة الدفع', color: '#f39c12' },
      confirmed: { label: 'تم التأكيد', color: '#3498db' },
      fulfilled: { label: 'تم التنفيذ', color: '#27ae60' },
      cancelled: { label: 'ملغي', color: '#e74c3c' }
    };
    return statuses[status] || statuses.pending_confirmation;
  };

  if (loading) {
    return (
      <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <section className="container" style={{ padding: '60px 20px 80px' }}>
      <Helmet>
        <title>نقشة | حسابي</title>
      </Helmet>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 1fr) 2fr', gap: 40 }}>
        {/* Sidebar Info */}
        <aside>
          <div className="card" style={{ padding: 32, textAlign: 'center', position: 'sticky', top: 100 }}>
            <div style={{
              width: 80, height: 80, borderRadius: '50%', background: 'var(--primary)',
              color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '2rem', fontWeight: 800, margin: '0 auto 20px',
              textTransform: 'uppercase'
            }}>
              {user?.displayName ? user.displayName[0] : (user?.email ? user.email[0] : 'U')}
            </div>
            <h2 style={{ fontSize: '1.4rem', fontWeight: 800, marginBottom: 4 }}>{user?.displayName || 'مستخدم'}</h2>
            <p style={{ color: '#666', fontSize: '0.9rem', marginBottom: 24 }}>{user?.email}</p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <button onClick={() => navigate('/track-order')} className="btn btn-outline btn-block">
                <i className="fas fa-search-location" style={{ marginLeft: 8 }} /> تتبع شحنة
              </button>
              <button onClick={handleLogout} className="btn btn-danger btn-block" style={{ background: '#fff', border: '1px solid var(--danger)', color: 'var(--danger)' }}>
                <i className="fas fa-sign-out-alt" style={{ marginLeft: 8 }} /> تسجيل الخروج
              </button>
            </div>
          </div>
        </aside>

        {/* Orders List */}
        <main>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: 24 }}>تاريخ الطلبات</h1>

          {orders.length === 0 ? (
            <div className="card" style={{ padding: 60, textAlign: 'center', color: '#888' }}>
              <i className="fas fa-shopping-bag" style={{ fontSize: '3rem', marginBottom: 20, opacity: 0.2 }} />
              <p style={{ fontSize: '1.1rem' }}>لم تقم بإجراء أي طلبات بعد.</p>
              <button
                onClick={() => navigate('/products')}
                className="btn btn-primary"
                style={{ marginTop: 20 }}
              >
                ابدأ التسوق الآن
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {orders.map(order => (
                <div key={order.id} className="card" style={{ padding: 24, transition: 'transform 0.2s' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                    <div>
                      <span style={{ fontSize: '0.8rem', color: '#999', display: 'block', marginBottom: 4 }}>رقم الطلب</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <strong style={{ fontSize: '1rem', color: 'var(--primary)' }}>#{order.id}</strong>
                        <button 
                          onClick={() => {
                            navigator.clipboard.writeText(order.id);
                            notify('تم نسخ رقم الطلب');
                          }}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#888', padding: 4 }}
                          title="نسخ رقم الطلب"
                        >
                          <i className="far fa-copy" />
                        </button>
                      </div>
                    </div>
                    <div style={{ textAlign: 'left' }}>
                      <span style={{ fontSize: '0.8rem', color: '#999', display: 'block', marginBottom: 4 }}>حالة الطلب</span>
                      <span style={{
                        padding: '4px 12px', borderRadius: 20, fontSize: '0.8rem', fontWeight: 700,
                        background: `${getStatusLabel(order.status).color}15`,
                        color: getStatusLabel(order.status).color
                      }}>
                        {getStatusLabel(order.status).label}
                      </span>
                    </div>
                  </div>

                  <div style={{ borderTop: '1px solid #eee', borderBottom: '1px solid #eee', padding: '16px 0', marginBottom: 16 }}>
                    {order.items?.map((item, i) => {
                      const itemImageSrc = item.image
                        ? (item.image.startsWith('http') ? item.image : `/${item.image}`)
                        : null;

                      return (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: i === order.items.length - 1 ? 0 : 12 }}>
                          {itemImageSrc ? (
                            <img
                              src={itemImageSrc}
                              alt={item.name || ''}
                              style={{ width: 44, height: 44, borderRadius: 6, objectFit: 'cover', background: '#f5f5f5' }}
                            />
                          ) : (
                            <div
                              style={{
                                width: 44,
                                height: 44,
                                borderRadius: 6,
                                background: '#f5f5f5',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#aaa',
                                flexShrink: 0
                              }}
                            >
                              <i className="fas fa-image" />
                            </div>
                          )}

                          <div style={{ flex: 1 }}>
                            <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: 2 }}>{item.name}</h4>
                            <p style={{ fontSize: '0.75rem', color: '#888' }}>
                              {item.size} — {item.color} — {item.quantity}×
                            </p>
                          </div>

                          <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                            {formatPrice((item.reference_price ?? item.price ?? 0) * (item.quantity ?? 0))}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.85rem', color: '#666' }}>
                      {order.createdAt?.toDate ? order.createdAt.toDate().toLocaleDateString('ar-EG', { dateStyle: 'long' }) : 'جاري المعالجة'}
                    </span>
                    <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--primary)' }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: 600, marginLeft: 4 }}>إجمالي:</span>
                      {formatPrice(order.final_total !== undefined ? order.final_total : (order.reference_total || 0))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      <style>{`
        @media (max-width: 900px) {
          section { padding-top: 40px !important; }
          div[style*="grid-template-columns"] { grid-template-columns: 1fr !important; gap: 30px !important; }
          aside .card { position: static !important; }
        }
      `}</style>
    </section>
  );
}
