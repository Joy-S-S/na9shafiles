import { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signInWithPopup, 
  GoogleAuthProvider,
  updateProfile
} from 'firebase/auth';
import { auth } from '../firebase';
import { Helmet } from 'react-helmet-async';
import { notify } from '../components/AppNotification';

export default function Login() {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/profile';

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isRegister) {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(userCredential.user, { displayName: name });
        notify('تم إنشاء الحساب بنجاح');
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        notify('تم تسجيل الدخول بنجاح');
      }
      navigate(from, { replace: true });
    } catch (err) {
      console.error(err);
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        notify('خطأ في البريد الإلكتروني أو كلمة المرور');
      } else if (err.code === 'auth/email-already-in-use') {
        notify('هذا البريد الإلكتروني مستخدم بالفعل');
      } else {
        notify('حدث خطأ ما. يرجى المحاولة مرة أخرى');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      notify('تم تسجيل الدخول بنجاح عبر جوجل');
      navigate(from, { replace: true });
    } catch (err) {
      console.error(err);
      notify('فشل تسجيل الدخول عبر جوجل');
    }
  };

  return (
    <section style={{ 
      minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)', padding: '40px 20px'
    }}>
      <Helmet>
        <title>{`نقشة | ${isRegister ? 'إنشاء حساب' : 'تسجيل الدخول'}`}</title>
      </Helmet>
      
      <div style={{ 
        width: '100%', maxWidth: 450, background: 'white', padding: 40, 
        borderRadius: 24, boxShadow: '0 20px 40px rgba(0,0,0,0.06)',
        border: '1px solid #eee'
      }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--primary)', marginBottom: 8 }}>
            {isRegister ? 'انضم إلى نقشة' : 'مرحباً بك مجدداً'}
          </h1>
          <p style={{ color: '#666', fontSize: '0.95rem' }}>
            {isRegister ? 'قم بإنشاء حساب للتمتع بتجربة تسوق أفضل' : 'سجل الدخول لمتابعة طلباتك'}
          </p>
        </div>

        <button 
          onClick={handleGoogleAuth}
          style={{ 
            width: '100%', padding: '12px', borderRadius: 12, border: '1px solid #ddd',
            background: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center',
            justifyContent: 'center', gap: 10, fontSize: '0.95rem', fontWeight: 600,
            marginBottom: 24, transition: 'all 0.2s'
          }}
          onMouseOver={e => e.currentTarget.style.background = '#f8f9fa'}
          onMouseOut={e => e.currentTarget.style.background = 'white'}
        >
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/pjax/google.png" alt="" style={{ width: 18 }} />
          المتابعة باستخدام جوجل
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
          <div style={{ flex: 1, height: 1, background: '#eee' }} />
          <span style={{ fontSize: '0.85rem', color: '#999' }}>أو عبر البريد</span>
          <div style={{ flex: 1, height: 1, background: '#eee' }} />
        </div>

        <form onSubmit={handleEmailAuth}>
          {isRegister && (
            <div className="form-group">
              <label className="form-label">الاسم الكامل</label>
              <input 
                type="text" 
                className="form-control" 
                required 
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="أدخل اسمك"
              />
            </div>
          )}
          <div className="form-group">
            <label className="form-label">البريد الإلكتروني</label>
            <input 
              type="email" 
              className="form-control" 
              required 
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="name@example.com"
            />
          </div>
          <div className="form-group">
            <label className="form-label">كلمة المرور</label>
            <input 
              type="password" 
              className="form-control" 
              required 
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              minLength={6}
            />
          </div>

          <button 
            type="submit" 
            className="btn btn-primary btn-block" 
            style={{ height: 52, fontSize: '1rem', marginTop: 12 }}
            disabled={loading}
          >
            {loading ? 'جاري المعالجة...' : isRegister ? 'إنشاء الحساب' : 'دخول'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: 24, fontSize: '0.9rem', color: '#666' }}>
          {isRegister ? 'لديك حساب بالفعل؟' : 'ليس لديك حساب؟'}
          <button 
            onClick={() => setIsRegister(!isRegister)}
            style={{ 
              background: 'none', border: 'none', color: 'var(--primary)', 
              fontWeight: 700, cursor: 'pointer', padding: '0 6px',
              textDecoration: 'underline'
            }}
          >
            {isRegister ? 'سجل الدخول' : 'أنشئ حساباً الآن'}
          </button>
        </p>
      </div>
    </section>
  );
}
