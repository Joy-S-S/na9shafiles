import { useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useProducts } from '../hooks/useProducts';
import { useScrollReveal } from '../hooks/useScrollReveal';
import ProductCard from '../components/ProductCard';
import AutoCarousel from '../components/AutoCarousel';
import { notify } from '../components/AppNotification';
import { Helmet } from 'react-helmet-async';
import OptimizedImage from '../components/OptimizedImage';
import s from '../styles/Home.module.css';

export default function Home() {
  const { products, categories: rawCategories, inventory, loading } = useProducts();
  useScrollReveal();

  const categories = useMemo(() => {
    return [...rawCategories].sort((a, b) => (a.order || 99) - (b.order || 99));
  }, [rawCategories]);

  const [formLoading, setFormLoading] = useState(false);
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', message: '' });
  const [settings, setSettings] = useState({ 
    categoryLimit: 5, 
    featuredLimit: 4,
    featuredProductIds: [],
    visibleCategoryIds: [],
    autoNewBadge: true,
    promoVideoUrl: '',
    heroTitle: 'عبّر عن نفسك بتصميماتنا',
    heroSubtitle: ''
  });

  const featured = settings.featuredProductIds?.length > 0 
    ? products.filter(p => settings.featuredProductIds.includes(p.id))
    : products.slice(0, settings.featuredLimit);
  const flagged = products.filter(p => p.isNew);
  const newArrivals = settings.autoNewBadge 
    ? (flagged.length > 0 ? flagged : products.slice(-10).reverse())
    : flagged;

  // Pick 7 products for the hero
  const heroProducts = useMemo(() => {
    if (products.length < 7) return products.slice(0, Math.min(7, products.length));
    const shuffled = [...products].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, 7);
  }, [products]);

  const [actualOrderCount, setActualOrderCount] = useState(0);
  const BASE_ORDERS = 195;

  useEffect(() => {
    const fetchOrderCount = async () => {
      try {
        const { collection, getDocs } = await import('firebase/firestore');
        const { db } = await import('../firebase');
        const snapshot = await getDocs(collection(db, 'orders'));
        setActualOrderCount(snapshot.size);
      } catch (err) {
        console.error('Error fetching order count:', err);
      }
    };

    const fetchSettings = async () => {
      try {
        const { doc, getDoc } = await import('firebase/firestore');
        const { db } = await import('../firebase');
        const snap = await getDoc(doc(db, 'settings', 'global'));
        if (snap.exists()) {
          setSettings(snap.data());
        }
      } catch (err) {
        console.error('Error fetching settings:', err);
      }
    };

    fetchOrderCount();
    fetchSettings();
  }, []);

  const salesCount = BASE_ORDERS + actualOrderCount;

  const mainProducts = heroProducts.slice(0, 4);

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      const { collection, addDoc, serverTimestamp } = await import('firebase/firestore');
      const { db } = await import('../firebase');
      
      await addDoc(collection(db, 'messages'), {
        ...formData,
        status: 'unread',
        createdAt: serverTimestamp()
      });
      
      const { sendTelegramMessage, escapeHTML } = await import('../utils/telegram');
      const msgText = `✉️ <b>رسالة جديدة من عميل!</b>\n\n` +
        `👤 <b>الاسم:</b> ${escapeHTML(formData.name)}\n` +
        `📞 <b>الهاتف:</b> ${escapeHTML(formData.phone)}\n` +
        `📧 <b>الإيميل:</b> ${escapeHTML(formData.email || 'غير متوفر')}\n\n` +
        `📝 <b>الرسالة:</b>\n${escapeHTML(formData.message)}`;
      
      await sendTelegramMessage(msgText);

      notify('تم إرسال رسالتك بنجاح! شكراً لتواصلك معنا.');
      setFormData({ name: '', email: '', phone: '', message: '' });
    } catch (err) {
      console.error('Error sending message:', err);
      notify('عذراً، حدث خطأ أثناء إرسال الرسالة. يرجى المحاولة لاحقاً.');
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>نقشة | أزياء مصرية بلمسة فنية جودة استثنائية</title>
        <meta name="description" content="نقشة - براند مصري يدمج الفن بالموضة. تسوق الهوديز، التيشيرتات، والشنط المصنوعة من القطن المصري 100% بتصميمات فريدة." />
        <meta property="og:title" content="نقشة | أزياء مصرية بلمسة فنية" />
        <meta property="og:image" content="/images/og-main.webp" />
      </Helmet>

      {/* Promo Ticker */}
      <div className={s.promoTicker}>
        <div className={s.tickerTrack}>
          <span>جودة عالية بأسعار مناسبة ✦ قطن مصري 100% ✦ طباعة DTF يابانية لا تزول ✦ شحن لكل مصر ✦ استبدال مجاني خلال 14 يوم ✦ جودة عالية بأسعار مناسبة ✦ قطن مصري 100% ✦ طباعة DTF يابانية لا تزول ✦ شحن لكل مصر ✦ استبدال مجاني خلال 14 يوم ✦</span>
        </div>
        <Link to="/products" className={s.tickerBtn}>تسوق الآن</Link>
      </div>

      {/* Hero */}
      <section className={s.hero}>
        <div className={`container ${s.heroInner}`}>
          <div className={s.heroText}>
            <h1>{settings.heroTitle || 'عبّر عن نفسك بتصميماتنا'}</h1>
            {settings.heroSubtitle && <p className={s.heroSubtitle}>{settings.heroSubtitle}</p>}

            <div className={`${s.heroVisual} ${s.mobileOnly}`}>
              {mainProducts.slice(0, 3).map((p, i) => (
                <Link to={`/product/${p.id}`} key={p.id}
                  className={`${s.heroCard} ${i === 1 ? s.heroCardMid : ''}`}
                  style={{ animationDelay: `${i * 0.15}s` }}>
                  <img 
                    src={p.image?.startsWith('http') ? p.image : `/${p.image}`} 
                    alt={p.name} 
                    fetchpriority="high"
                  />
                </Link>
              ))}
            </div>

            <div className={s.heroStats}>
              <div className={s.stat}><strong>{salesCount}+</strong><span>طلب ناجح</span></div>
              <div className={s.statDivider} />
              <div className={s.stat}><strong>27+</strong><span>منتج</span></div>
              <div className={s.statDivider} />
              <div className={s.stat}><strong>100%</strong><span>قطن مصري</span></div>
              <div className={s.statDivider} />
              <div className={s.stat}><strong>{categories.length || 5}+</strong><span>فئات</span></div>
            </div>

            <div className={s.heroCta}>
              <Link to="/products" className="btn btn-primary btn-lg">تسوق الآن</Link>
            </div>
          </div>

          <div className={`${s.heroVisual} ${s.desktopOnly}`}>
            {mainProducts.map((p, i) => (
              <Link to={`/product/${p.id}`} key={p.id}
                className={`${s.heroCard} ${(i === 1 || i === 2) ? s.heroCardMid : ''}`}
                style={{ animationDelay: `${i * 0.15}s` }}>
                <img 
                  src={p.image?.startsWith('http') ? p.image : `/${p.image}`} 
                  alt={p.name} 
                  fetchpriority="high"
                />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* New Arrivals */}
      {newArrivals.length > 0 && (
        <section className={`${s.section} ${s.sectionAlt}`} style={{ paddingLeft: 0, paddingRight: 0, overflow: 'hidden' }}>
          <AutoCarousel
            items={newArrivals}
            interval={3500}
            renderItem={(product) => <ProductCard product={product} inventory={inventory} />}
          />
        </section>
      )}

      {/* Categories */}
      <section className={s.section}>
        <div className="container">
          <h2 className="section-title reveal">تصفح الفئات</h2>
          <div className={s.catGrid}>
            {(settings.visibleCategoryIds?.length > 0 
              ? categories.filter(cat => settings.visibleCategoryIds.includes(cat.id || cat.docId))
              : categories.slice(0, settings.categoryLimit)
            ).map((cat, i) => {
              const categorySlug = cat.id || cat.docId;
              const displayName = cat.name || categorySlug;
              return (
                <Link to={`/products/${categorySlug}`} key={cat.docId || cat.id} className={`${s.catCard} reveal reveal-delay-${i + 1}`}>
                  <div className={s.catImgWrap}>
                    <OptimizedImage src={cat.image} categoryId={categorySlug} alt={displayName} />
                    <div className={s.catOverlay} />
                  </div>
                  <h3>{displayName}</h3>
                </Link>
              );
            })}
          </div>
          <div className="text-center reveal" style={{ marginTop: '1.5rem' }}>
            <Link to="/categories" className="btn btn-outline btn-lg">مشاهدة الكل</Link>
          </div>
        </div>
      </section>

      {/* Featured Products */}
      <section className={`${s.section} ${s.sectionAlt}`}>
        <div className="container">
          <h2 className="section-title reveal">منتجات مميزة</h2>
          {loading ? (
            <div className="page-loader"><div className="spinner" /></div>
          ) : (
            <div className={s.featuredGrid}>
              {featured.map((product, i) => (
                <div key={product.id} className={`reveal reveal-delay-${i + 1}`}>
                  <ProductCard product={product} inventory={inventory} />
                </div>
              ))}
            </div>
          )}
          <div className="text-center reveal" style={{ marginTop: '1.5rem' }}>
            <Link to="/products" className="btn btn-outline btn-lg">مشاهدة الكل</Link>
          </div>
        </div>
      </section>

      {/* Why Na9sha */}
      <section className={s.section}>
        <div className="container">
          <h2 className="section-title reveal">ليه نقشة؟</h2>
          <div className={s.whyGrid}>
            {[
              { icon: 'fa-gem', title: 'جودة لا مثيل لها', desc: 'قطن مصري 100% مع تقفيل ممتاز يضمن راحة ومتانة لفترة طويلة' },
              { icon: 'fa-palette', title: 'تصميمات فريدة', desc: 'تصميمات مبتكرة تعبر عن شخصيتك، مستوحاة من الثقافة الشبابية' },
              { icon: 'fa-bolt', title: 'شحن سريع وآمن', desc: 'نوصل لكل مصر خلال 3-5 أيام عمل مع تغليف أنيق يحافظ على المنتج' },
              { icon: 'fa-headset', title: 'دعم فني متواصل', desc: 'فريق عمل متخصص للرد على استفساراتكم ومساعدتكم في أي وقت' },
            ].map((item, i) => (
              <div className={`${s.whyCard} reveal reveal-delay-${i + 1}`} key={i}>
                <div className={s.whyIcon}><i className={`fas ${item.icon}`} /></div>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Promo Video */}
      {settings.promoVideoUrl && (
        <section className={`${s.section} ${s.sectionAlt}`}>
          <div className="container">
            <h2 className="section-title reveal">فيديو ترويجي</h2>
            <div className={s.videoWrapper} style={{ 
              position: 'relative', 
              paddingBottom: '56.25%', 
              height: 0, 
              borderRadius: '24px', 
              overflow: 'hidden',
              boxShadow: '0 20px 50px rgba(0,0,0,0.1)'
            }}>
              <iframe
                style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
                src={settings.promoVideoUrl.replace('watch?v=', 'embed/')}
                title="Promo Video"
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </section>
      )}

      {/* Contact */}
      <section className={s.section} id="contact">
        <div className="container">
          <h2 className="section-title reveal">تواصل معنا</h2>
          <div className={s.contactGrid}>
            <form className={`${s.contactForm} reveal`} onSubmit={handleContactSubmit}>
              <div className={s.contactFormFields}>
                <div className="form-group">
                  <label className="form-label">الاسم الكامل</label>
                  <input 
                    type="text" className="form-control" required 
                    value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">البريد الإلكتروني</label>
                  <input 
                    type="email" className="form-control" 
                    value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">رقم الهاتف</label>
                  <input 
                    type="tel" className="form-control" required 
                    value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})}
                  />
                </div>
                <div className={`form-group ${s.contactFormFull}`}>
                  <label className="form-label">الرسالة</label>
                  <textarea 
                    className="form-control" rows="4" required 
                    value={formData.message} onChange={e => setFormData({...formData, message: e.target.value})}
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={formLoading}>
                {formLoading ? 'جاري الإرسال...' : 'إرسال الرسالة'}
              </button>
            </form>
          </div>
        </div>
      </section>
    </>
  );
}
