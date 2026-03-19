import { useState } from 'react';
import { db } from '../firebase';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { Helmet } from 'react-helmet-async';
import { formatPrice } from '../utils/format';
import s from '../styles/TrackOrder.module.css';

const ORDER_STATUSES = {
  pending_confirmation: { label: 'قيد التأكيد', icon: 'fa-clock', color: '#f39c12', step: 1 },
  pending_payment_review: { label: 'مراجعة الدفع', icon: 'fa-search-dollar', color: '#f39c12', step: 1 },
  confirmed: { label: 'تم التأكيد', icon: 'fa-check-circle', color: '#3498db', step: 2 },
  fulfilled: { label: 'تم التنفيذ', icon: 'fa-box-open', color: '#27ae60', step: 3 },
  cancelled: { label: 'ملغي', icon: 'fa-times-circle', color: '#e74c3c', step: 0 }
};

const normalizePhone = (phone) => {
  let cleaned = phone.replace(/[\s-]/g, '');
  if (cleaned.startsWith('+20')) cleaned = '0' + cleaned.slice(3);
  else if (cleaned.startsWith('0020')) cleaned = '0' + cleaned.slice(4);
  else if (cleaned.startsWith('20') && cleaned.length === 12) cleaned = '0' + cleaned.slice(2);
  return cleaned;
};

export default function TrackOrder() {
  const [orderQuery, setOrderQuery] = useState('');
  const [order, setOrder] = useState(null);
  const [allOrders, setAllOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleTrack = async (e) => {
    e.preventDefault();
    if (!orderQuery.trim()) return;

    setLoading(true);
    setError('');
    setOrder(null);
    setAllOrders([]);

    try {
      // First try by Document ID (Order ID)
      const directRef = doc(db, 'orders', orderQuery.trim());
      const directSnap = await getDoc(directRef);

      if (directSnap.exists()) {
        setOrder({ id: directSnap.id, ...directSnap.data() });
      } else {
        // Then try by Phone Number
        const normPhone = normalizePhone(orderQuery.trim());
        const phoneVariations = [
          orderQuery.trim(),
          normPhone,
          `+2${normPhone}`,
          `002${normPhone}`,
          `2${normPhone}`
        ];
        const uniquePhones = [...new Set(phoneVariations)].slice(0, 10);

        const q = query(collection(db, 'orders'), where('customer.phone', 'in', uniquePhones));
        const querySnap = await getDocs(q);

        if (!querySnap.empty) {
          const docs = querySnap.docs.map(d => ({ id: d.id, ...d.data() }));
          docs.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
          if (docs.length === 1) {
            setOrder(docs[0]);
          } else {
            setAllOrders(docs);
          }
        } else {
          setError('لم يتم العثور على طلب بهذا الرقم أو المعرف. يرجى التأكد من البيانات والمحاولة مرة أخرى.');
        }
      }
    } catch (err) {
      if (import.meta.env.DEV) console.error('Tracking error:', err);
      setError('حدث خطأ أثناء البحث. يرجى المحاولة لاحقاً.');
    } finally {
      setLoading(false);
    }
  };

  const statusInfo = order ? ORDER_STATUSES[order.status || 'pending_confirmation'] : null;

  return (
    <div className={s.page}>
      <Helmet>
        <title>نقشة | تتبع طلبك</title>
        <meta name="description" content="تابع حالة طلبك من نقشة بكل سهولة. أدخل رقم الطلب أو رقم هاتفك لمعرفة أين وصل طلبك." />
      </Helmet>

      <div className="container">
        <div className={s.trackCard}>
          <h1 className={s.title}>تتبع طلبك</h1>
          <p className={s.subtitle}>أدخل رقم الطلب أو رقم الهاتف المستخدم عند الشراء</p>

          <form onSubmit={handleTrack} className={s.searchForm}>
            <input
              type="text"
              dir="ltr"
              style={{ textAlign: 'left' }}
              placeholder="01012345678 أو رقم الطلب"
              value={orderQuery}
              onChange={(e) => setOrderQuery(e.target.value)}
              className={s.input}
            />
            <button type="submit" className={s.button} disabled={loading}>
              {loading ? 'جاري البحث...' : 'تتبع الآن'}
            </button>
          </form>

          {error && <div className={s.error}>{error}</div>}

          {/* Multiple Orders List */}
          {allOrders.length > 1 && !order && (
            <div className={s.result} style={{ textAlign: 'center' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: 20 }}>
                تم العثور على {allOrders.length} طلبات مرتبطة بهذا الرقم
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {allOrders.map(o => {
                  const st = ORDER_STATUSES[o.status || 'pending_confirmation'];
                  return (
                    <button
                      key={o.id}
                      onClick={() => setOrder(o)}
                      style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        padding: '14px 18px', background: '#fdfdfd', border: '1.5px solid #eee',
                        borderRadius: 12, cursor: 'pointer', transition: 'all 0.2s',
                        fontFamily: 'var(--font)', width: '100%', textAlign: 'right'
                      }}
                    >
                      <div>
                        <strong style={{ color: 'var(--primary)', fontFamily: 'monospace' }}>#{o.id.slice(0, 8)}</strong>
                        <span style={{ marginRight: 12, fontSize: '0.85rem', color: '#888' }}>
                          {o.createdAt?.toDate ? o.createdAt.toDate().toLocaleDateString('ar-EG') : ''}
                        </span>
                      </div>
                      <span style={{
                        padding: '4px 12px', borderRadius: 20, fontSize: '0.8rem',
                        fontWeight: 700, color: '#fff', background: st?.color || '#999'
                      }}>
                        {st?.label || 'غير معروف'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {order && (
            <div className={s.result}>
              {allOrders.length > 1 && (
                <button
                  onClick={() => setOrder(null)}
                  style={{ marginBottom: 20, background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  <i className="fas fa-arrow-right" /> العودة للنتائج
                </button>
              )}
              <div className={s.orderMeta}>
                <span>رقم الطلب: <strong className={s.orderId}>{order.id}</strong></span>
                <span>تاريخ الطلب: <strong>{order.createdAt?.toDate ? order.createdAt.toDate().toLocaleDateString('ar-EG') : 'غير متوفر'}</strong></span>
              </div>

              <div className={s.statusBanner} style={{ backgroundColor: statusInfo.color + '15', color: statusInfo.color }}>
                <i className={`fas ${statusInfo.icon}`} />
                <span>حالة الطلب الحالية: <strong>{statusInfo.label}</strong></span>
              </div>

              {order.status !== 'cancelled' && (
                <div className={s.progressWrapper}>
                  <div className={s.progressBar}>
                    <div
                      className={s.progressFill}
                      style={{ width: `${(statusInfo.step / 5) * 100}%`, backgroundColor: statusInfo.color }}
                    />
                  </div>
                  <div className={s.steps}>
                    {Object.entries(ORDER_STATUSES)
                      .filter(([, step]) => step.step > 0)
                      .sort(([, a], [, b]) => a.step - b.step)
                      .map(([statusKey, step]) => (
                        <div key={statusKey} className={`${s.step} ${statusInfo.step >= step.step ? s.stepActive : ''}`}>
                          <div
                            className={s.stepDot}
                            style={{ backgroundColor: statusInfo.step >= step.step ? statusInfo.color : '#ddd' }}
                          >
                            <i className={`fas ${step.icon}`} />
                          </div>
                          <span className={s.stepLabel}>{step.label}</span>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              <div className={s.orderSummary}>
                <h3>ملخص الطلب</h3>
                <div className={s.summaryItems}>
                  {order.items?.map((item, i) => (
                    <div key={i} className={s.item}>
                      <span className={s.itemName}>{item.name} x {item.quantity}</span>
                      <span className={s.itemMeta}>{item.size} / {item.color}</span>
                    </div>
                  ))}
                </div>
                <div className={s.total}>
                  <span>الإجمالي:</span>
                  <strong>{formatPrice(order.final_total !== undefined ? order.final_total : (order.reference_total || 0))}</strong>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
