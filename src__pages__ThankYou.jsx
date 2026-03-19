import { useSearchParams, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

export default function ThankYou() {
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get('orderId') || 'غير متاح';
  const method = searchParams.get('method');

  const whatsappMessage = `أهلاً، قمت بعمل طلب رقم ${orderId} وهذه صورة التحويل`;
  const whatsappNumber = '201101062305';
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`;

  return (
    <section className="container" style={{ padding: '80px 0', textAlign: 'center', minHeight: '60vh' }}>
      <Helmet>
        <title>نقشة | شكراً لطلبك</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      
      <div style={{ maxWidth: '600px', margin: '0 auto', padding: '40px 20px', background: '#fff', borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>
        {method === 'cod' ? (
          <>
            <div style={{ fontSize: '4rem', color: '#2ecc71', marginBottom: '20px' }}>
              <i className="fas fa-check-circle" />
            </div>
            <h1 style={{ fontSize: '2rem', marginBottom: '16px', color: 'var(--text-dark)' }}>تم تسجيل طلبك بنجاح!</h1>
            <p style={{ fontSize: '1.2rem', color: 'var(--text-muted)', marginBottom: '30px', lineHeight: '1.6' }}>
              الدفع نقداً عند الاستلام. سيتم التواصل معك هاتفياً قريباً لتأكيد العنوان والطلب قبل الشحن.
            </p>
            <div style={{ background: '#f8f9fa', padding: '16px', borderRadius: '8px', fontSize: '1.1rem', marginBottom: '30px' }}>
              <strong>رقم الطلب:</strong> <span style={{ fontFamily: 'monospace', letterSpacing: '1px' }}>{orderId}</span>
            </div>
          </>
        ) : method === 'wallet' ? (
          <>
            <div style={{ fontSize: '4rem', color: '#f39c12', marginBottom: '20px' }}>
              <i className="fas fa-clock" />
            </div>
            <h1 style={{ fontSize: '2rem', marginBottom: '16px', color: 'var(--text-dark)' }}>طلبك قيد المراجعة</h1>
            <p style={{ fontSize: '1.2rem', color: 'var(--text-muted)', marginBottom: '20px', lineHeight: '1.6' }}>
              تم تسجيل الطلب برقم: <strong><span style={{ fontFamily: 'monospace', letterSpacing: '1px' }}>{orderId}</span></strong>
            </p>
            <p style={{ fontSize: '1.1rem', marginBottom: '20px', lineHeight: '1.8', color: 'var(--text-dark)' }}>
              لتأكيد عملية الشحن، يرجى إرسال صورة إيصال فودافون كاش أو إنستا باي على رقم الواتساب الخاص بنا.
            </p>
            
            <div style={{ background: '#f8f9fa', padding: '12px', borderRadius: '8px', fontSize: '1.2rem', fontWeight: 'bold', marginBottom: '20px', color: 'var(--text-dark)' }}>
              رقم الواتساب: <span style={{ fontFamily: 'monospace', letterSpacing: '1px' }}>{whatsappNumber}</span>
            </div>

            <a 
              href={whatsappUrl} 
              target="_blank" 
              rel="noopener noreferrer" 
              className="btn btn-primary btn-lg"
              style={{ background: '#25D366', borderColor: '#25D366', display: 'inline-flex', alignItems: 'center', gap: '10px', fontSize: '1.1rem', padding: '12px 24px', borderRadius: '8px', width: '100%', justifyContent: 'center' }}
            >
              <i className="fab fa-whatsapp" style={{ fontSize: '1.4rem' }} /> اضغط للمراسلة عبر واتساب
            </a>
          </>
        ) : (
          <>
            <div style={{ fontSize: '4rem', color: '#e74c3c', marginBottom: '20px' }}>
              <i className="fas fa-exclamation-circle" />
            </div>
            <h1 style={{ fontSize: '2rem', marginBottom: '16px', color: 'var(--text-dark)' }}>طريقة الدفع غير معروفة</h1>
            <p style={{ fontSize: '1.2rem', color: 'var(--text-muted)', marginBottom: '30px', lineHeight: '1.6' }}>
              تم تسجيل الطلب ولكن هناك مشكلة في تحديد طريقة الدفع. يرجى التواصل مع الإدارة.
            </p>
            <div style={{ background: '#f8f9fa', padding: '16px', borderRadius: '8px', fontSize: '1.1rem', marginBottom: '30px' }}>
              <strong>رقم الطلب:</strong> <span style={{ fontFamily: 'monospace', letterSpacing: '1px' }}>{orderId}</span>
            </div>
          </>
        )}

        <div style={{ marginTop: '40px' }}>
          <Link to="/" className="btn btn-outline" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <i className="fas fa-arrow-right" /> العودة للرئيسية
          </Link>
        </div>
      </div>
    </section>
  );
}
