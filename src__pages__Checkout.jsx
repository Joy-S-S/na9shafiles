import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { formatPrice } from '../utils/format';
import { db, auth } from '../firebase';
import { serverTimestamp, doc, getDoc, collection, addDoc } from 'firebase/firestore';
import { notify } from '../components/AppNotification';
import { Helmet } from 'react-helmet-async';
import s from '../styles/Checkout.module.css';

export default function Checkout() {
  const { cart, subtotal, clearCart } = useCart();
  const navigate = useNavigate();
  const [city, setCity] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [senderNumber, setSenderNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [currentUser, setCurrentUser] = useState(auth.currentUser);
  const [shippingConfig, setShippingConfig] = useState({ cities: {} });

  useEffect(() => {
    const unsub = auth.onAuthStateChanged(u => setCurrentUser(u));
    return () => unsub();
  }, []);

  useEffect(() => {
    const fetchShipping = async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'shippingConfig'));
        if (snap.exists()) setShippingConfig(snap.data());
      } catch (err) {
        console.error('Error fetching shipping:', err);
      }
    };
    fetchShipping();
  }, []);

  // Safe fallback if cities are not loaded yet or empty
  const shippingCost = city && shippingConfig?.cities ? (shippingConfig.cities[city] || 0) : 0;
  const total = subtotal + shippingCost;

  if (cart.length === 0) {
    return (
      <section className="container text-center" style={{ padding: '5rem 0' }}>
        <p style={{ fontSize: '1.2rem', fontWeight: 600 }}>لا توجد عناصر في السلة</p>
      </section>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const formData = new FormData(e.target);
    const name = (formData.get('full-name') || '').trim();
    const phone = (formData.get('phone') || '').trim();
    const email = (formData.get('email') || '').trim();
    const address = (formData.get('address') || '').trim();
    const selectedCity = (formData.get('city') || '').trim();
    const trimmedSender = senderNumber.trim();

    if (name.length < 3) { notify('الرجاء إدخال الاسم الكامل (3 أحرف على الأقل)'); return; }
    if (!/^(?:\+20|0020|0)?1[0125][0-9]{8}$/.test(phone)) { notify('الرجاء إدخال رقم هاتف مصري صحيح'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { notify('الرجاء إدخال بريد إلكتروني صحيح'); return; }
    if (address.length < 10) { notify('الرجاء إدخال عنوان تفصيلي (10 أحرف على الأقل)'); return; }
    if (!selectedCity) { notify('الرجاء اختيار المدينة'); return; }

    // Validate wallet sender strictly
    if (paymentMethod === 'wallet') {
      if (!trimmedSender) {
        notify('الرجاء إدخال رقم المرسل');
        return;
      }
      if (!/^(?:\+20|0020|0)?1[0125][0-9]{8}$/.test(trimmedSender)) {
        notify('الرجاء إدخال رقم هاتف مصري صحيح للمحفظة');
        return;
      }
    }

    const invalidItems = cart.filter(item => !item.variantId || item.variantId === '');
    if (invalidItems.length > 0) {
      notify('عذراً، بعض المنتجات في عربة التسوق غير مكتملة المواصفات. يرجى إزالتها وإضافتها مجدداً.');
      return;
    }

    setSubmitting(true);

    const orderPayload = {
      status: paymentMethod === 'cod' ? 'pending_confirmation' : 'pending_payment_review',
      customer: {
        name,
        phone,
        email,
        address,
        city: selectedCity,
      },
      notes: (formData.get('notes') || '').trim(),
      payment_method: paymentMethod,
      wallet_sender: paymentMethod === 'wallet' ? trimmedSender : '',
      items: cart.map(item => ({
        productId: item.id || '',
        variantId: item.variantId || '',
        name: item.name || '',
        category: item.category || '',
        size: item.size || '',
        color: item.color || '',
        quantity: item.quantity,
        reference_price: item.price,
        image: item.image || '',
      })),
      reference_subtotal: subtotal,
      reference_shipping: shippingCost,
      reference_total: total,
      createdAt: serverTimestamp(),
    };

    try {
      const docRef = await addDoc(collection(db, 'orders'), orderPayload);
      clearCart();
      navigate(`/thank-you?orderId=${docRef.id}&method=${paymentMethod}`);
    } catch (err) {
      console.error('Order error:', err);
      notify('حدث خطأ أثناء إتمام الطلب. يرجى المحاولة مرة أخرى.');
      setSubmitting(false);
    }
  };

  const hasCities = shippingConfig?.cities && Object.keys(shippingConfig.cities).length > 0;

  return (
    <section style={{ padding: '60px 0 80px' }}>
      <Helmet>
        <title>نقشة | إرسال طلب الشراء</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <div className="container">
        <h1 className="section-title">إرسال طلب الشراء</h1>
        <div className={s.checkoutGrid}>
          <form className={s.formCard} onSubmit={handleSubmit}>
            <h3 className={s.sectionTitle}><i className="fas fa-user" /> معلومات العميل</h3>
            <div className={s.formGrid}>
              <div className="form-group">
                <label htmlFor="full-name" className="form-label">الاسم الكامل</label>
                <input id="full-name" name="full-name" className="form-control" required autoComplete="name" defaultValue={currentUser?.displayName || ''} />
              </div>
              <div className="form-group">
                <label htmlFor="phone" className="form-label">رقم الهاتف</label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  className="form-control"
                  placeholder="010XXXXXXXX"
                  pattern="(?:\+20|0020|0)?1[0125][0-9]{8}"
                  autoComplete="tel"
                  required
                />
              </div>
              <div className={`form-group ${s.fullWidth}`}>
                <label htmlFor="email" className="form-label">البريد الإلكتروني</label>
                <input id="email" name="email" type="email" className="form-control" required autoComplete="email" defaultValue={currentUser?.email || ''} />
              </div>
            </div>

            <h3 className={s.sectionTitle}><i className="fas fa-map-marker-alt" /> عنوان الشحن</h3>
            <div className={s.formGrid}>
              <div className={`form-group ${s.fullWidth}`}>
                <label htmlFor="address" className="form-label">العنوان</label>
                <input id="address" name="address" className="form-control" placeholder="رقم الشارع، المبنى، الشقة" required autoComplete="street-address" />
              </div>
              <div className={`form-group ${s.fullWidth}`}>
                <label className="form-label">المدينة</label>
                <select name="city" className="form-control" value={city} onChange={e => setCity(e.target.value)} required>
                  <option value="">اختر المدينة</option>
                  {hasCities ? (
                    Object.entries(shippingConfig.cities).map(([name, cost]) => (
                      <option key={name} value={name}>{name} ({cost} ج.م)</option>
                    ))
                  ) : (
                    <option value="" disabled>جاري تحميل المدن...</option>
                  )}
                </select>
              </div>
              <div className={`form-group ${s.fullWidth}`}>
                <label className="form-label">ملاحظات (اختياري)</label>
                <textarea name="notes" className="form-control" rows="3" />
              </div>
            </div>

            <h3 className={s.sectionTitle}><i className="fas fa-credit-card" /> طريقة الدفع</h3>

            <div className={s.paymentOptions}>
              <div
                className={`${s.paymentCard} ${paymentMethod === 'cod' ? s.paymentCardActive : ''}`}
                onClick={() => setPaymentMethod('cod')}
              >
                <label className={s.paymentOption}>
                  <input type="radio" name="payment" value="cod" checked={paymentMethod === 'cod'} readOnly />
                  <span className={s.paymentText}>الدفع نقداً عند الاستلام</span>
                </label>
                <p className={s.paymentDesc}>
                  سيتم التواصل معك هاتفياً لتأكيد العنوان والطلب قبل الشحن.
                </p>
              </div>

              <div
                className={`${s.paymentCard} ${paymentMethod === 'wallet' ? s.paymentCardActive : ''}`}
                onClick={() => setPaymentMethod('wallet')}
              >
                <label className={s.paymentOption}>
                  <input type="radio" name="payment" value="wallet" checked={paymentMethod === 'wallet'} readOnly />
                  <span className={s.paymentText}>محفظة إلكترونية (فودافون كاش / إنستا باي)</span>
                </label>
                <p className={s.paymentDesc}>
                  قم بإرسال الطلب أولاً، ثم حوّل المبلغ لـ <strong style={{ color: 'var(--primary)', letterSpacing: '1px' }}>01101062305</strong> وأرسل صورة الإيصال عبر واتساب لتأكيد طلبك.
                </p>

                {paymentMethod === 'wallet' && (
                  <div className={s.walletFields} onClick={e => e.stopPropagation()}>
                    <div className="form-group" style={{ marginTop: '16px' }}>
                      <label className="form-label" style={{ fontSize: '0.85rem' }}>الرقم الذي سيتم التحويل منه</label>
                      <input
                        type="tel"
                        className="form-control"
                        placeholder="01XXXXXXXXX"
                        value={senderNumber}
                        onChange={e => setSenderNumber(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <button
              type="submit"
              className={`btn btn-primary btn-lg btn-block ${s.submitBtn} ${submitting ? 'loading' : ''}`}
              disabled={submitting}
            >
              {submitting ? 'جاري إرسال الطلب...' : 'إرسال طلب الشراء'}
            </button>
          </form>

          {/* Summary */}
          <div className={s.summaryCard}>
            <h3 className={s.sectionTitle}><i className="fas fa-shopping-cart" /> ملخص الطلب</h3>
            {cart.map(item => (
              <div key={item.uniqueId} className={s.summaryItem}>
                <img src={`/${item.image}`} alt={item.name} className={s.itemThumb} />
                <div className={s.itemInfo}>
                  <p className={s.itemName}>{item.name}</p>
                  <p className={s.itemMeta}>{item.quantity} × {formatPrice(item.price)}</p>
                </div>
                <span className={s.itemTotalPrice}>{formatPrice(item.price * item.quantity)}</span>
              </div>
            ))}

            <div className={s.summaryLine} style={{ marginTop: 16 }}>
              <span style={{ color: 'var(--text-light)' }}>المجموع الفرعي</span>
              <span style={{ fontWeight: 600 }}>{formatPrice(subtotal)}</span>
            </div>
            <div className={s.summaryLine}>
              <span style={{ color: 'var(--text-light)' }}>الشحن المبدئي</span>
              <span style={{ fontWeight: 600 }}>{formatPrice(shippingCost)}</span>
            </div>

            <div className={s.totalPoint}>
              <span className={s.totalLabel}>المجموع التقريبي</span>
              <span className={s.totalValue}>{formatPrice(total)}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
