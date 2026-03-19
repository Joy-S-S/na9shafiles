import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { formatPrice } from '../utils/format';
import { Helmet } from 'react-helmet-async';
import s from '../styles/Cart.module.css';

export default function Cart() {
  const { cart, removeItem, updateQuantity, subtotal } = useCart();

  if (cart.length === 0) {
    return (
      <div className="container">
        <section className={s.emptyState}>
          <i className={`fas fa-shopping-basket ${s.emptyIcon}`} />
          <p style={{ fontSize: '1.2rem', fontWeight: 600, marginBottom: 24 }}>عربة التسوق فارغة</p>
          <Link to="/products" className="btn btn-primary btn-lg">تصفح المنتجات</Link>
        </section>
      </div>
    );
  }

  return (
    <section style={{ padding: '60px 0 80px' }}>
      <Helmet>
        <title>نقشة | عربة التسوق</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <div className="container">
        <h1 className="section-title">عربة التسوق</h1>
        <div className={s.cartGrid}>
          {/* Items */}
          <div className={s.itemsList}>
            {cart.map(item => (
              <div key={item.uniqueId} className={s.cartItem}>
                <img src={item.image?.startsWith('http') ? item.image : `/${item.image}`} alt={item.name} className={s.itemImage} />
                <div className={s.itemInfo}>
                  <h3>{item.name}</h3>
                  <div className={s.itemMeta}>
                    {item.size && <span>الحجم: {item.size}</span>}
                    {item.color && <span>اللون: {item.color}</span>}
                  </div>
                </div>
                <div className={s.itemActions}>
                  <span className={s.itemPrice}>
                    {formatPrice(item.price * item.quantity)}
                  </span>
                  <div className={s.qtyPicker}>
                    <button className={s.qtyBtn}
                      onClick={() => updateQuantity(item.uniqueId, item.quantity - 1)}>-</button>
                    <span className={s.qtyValue}>{item.quantity}</span>
                    <button className={s.qtyBtn}
                      onClick={() => updateQuantity(item.uniqueId, item.quantity + 1)}
                      style={{ opacity: (item.maxStock !== undefined && item.quantity >= item.maxStock) ? 0.5 : 1, cursor: (item.maxStock !== undefined && item.quantity >= item.maxStock) ? 'not-allowed' : 'pointer' }}
                      disabled={item.maxStock !== undefined && item.quantity >= item.maxStock}
                      title={(item.maxStock !== undefined && item.quantity >= item.maxStock) ? 'أقصى كمية متاحة' : ''}
                    >+</button>
                  </div>
                  <button onClick={() => removeItem(item.uniqueId)} className={s.removeBtn}>
                    <i className="fas fa-trash-alt" /> إزالة
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Summary */}
          <div className={s.summaryCard}>
            <h3 className={s.summaryTitle}>ملخص الطلب</h3>
            
            <div className={s.summaryRow}>
              <span className={s.summaryLabel}>المجموع الفرعي</span>
              <span className={s.summaryValue}>{formatPrice(subtotal)}</span>
            </div>
            
            <div className={s.summaryRow}>
              <span className={s.summaryLabel}>الشحن</span>
              <span className={s.summaryValue} style={{ color: 'var(--text-muted)', fontWeight: 500 }}>يُحدد عند الدفع</span>
            </div>
            
            <div className={s.divider} />
            
            <div className={s.totalRow}>
              <span className={s.totalLabel}>المجموع</span>
              <span className={s.totalValue}>{formatPrice(subtotal)}</span>
            </div>
            
            <Link to="/checkout" className={`btn btn-primary btn-lg btn-block ${s.checkoutBtn}`}>
              إتمام الشراء
            </Link>
            <Link to="/products" className="btn btn-outline btn-block" style={{ marginTop: 10, textAlign: 'center', display: 'block' }}>
              <i className="fas fa-arrow-right" style={{ marginLeft: 6 }} /> متابعة التسوق
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
