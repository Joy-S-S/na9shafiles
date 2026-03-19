import { useState, useEffect } from 'react';
import { lazy, Suspense } from 'react';
import { Routes, Route, Link, useLocation } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import Layout from './components/Layout';
import ScrollToTop from './components/ScrollToTop';
import ErrorBoundary from './components/ErrorBoundary';
import Home from './pages/Home';
import Products from './pages/Products';
import Categories from './pages/Categories';
import ProductDetails from './pages/ProductDetails';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import ThankYou from './pages/ThankYou';
import Wishlist from './pages/Wishlist';
import Maintenance from './pages/Maintenance';

const Admin = lazy(() => import('./pages/Admin'));
const TrackOrder = lazy(() => import('./pages/TrackOrder'));
const Login = lazy(() => import('./pages/Login'));
const Profile = lazy(() => import('./pages/Profile'));

// Loading Fallback
const PageLoader = () => (
  <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <div className="spinner" style={{ width: 40, height: 40, border: '4px solid #eee', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
  </div>
);

export default function App() {
  const [maintenance, setMaintenance] = useState(false);
  const location = useLocation();
  const isAdminPath = location.pathname.startsWith('/admin');

  useEffect(() => {
    // Persistent listener for maintenance status
    const unsub = onSnapshot(doc(db, 'settings', 'homeConfig'), (snap) => {
      if (snap.exists()) {
        setMaintenance(snap.data().maintenanceMode || false);
      }
    });
    return () => unsub();
  }, []);

  if (maintenance && !isAdminPath) {
    return <Maintenance />;
  }

  return (
    <ErrorBoundary>
      <ScrollToTop />
      <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/products" element={<Products />} />
        <Route path="/products/:categorySlug" element={<Products />} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/product/:id" element={<ProductDetails />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/thank-you" element={<ThankYou />} />
        <Route path="/wishlist" element={<Wishlist />} />
        <Route path="/track-order" element={
          <Suspense fallback={<PageLoader />}>
            <TrackOrder />
          </Suspense>
        } />
        <Route path="/login" element={
          <Suspense fallback={<PageLoader />}>
            <Login />
          </Suspense>
        } />
        <Route path="/profile" element={
          <Suspense fallback={<PageLoader />}>
            <Profile />
          </Suspense>
        } />
      </Route>
      <Route path="/admin" element={
        <Suspense fallback={<PageLoader />}>
          <Admin />
        </Suspense>
      } />
      <Route path="*" element={
        <div className="container text-center" style={{ padding: '5rem 0', minHeight: '60vh' }}>
          <div style={{
            fontSize: '6rem', fontWeight: 900, color: 'var(--primary)',
            lineHeight: 1, marginBottom: 8, opacity: 0.15
          }}>404</div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: 8, color: 'var(--text)' }}>
            عذراً، هذه الصفحة غير موجودة
          </h1>
          <p style={{ fontSize: '1rem', color: 'var(--text-light)', marginBottom: 32, maxWidth: 460, margin: '0 auto 32px' }}>
            الصفحة التي تبحث عنها ربما تم نقلها أو حذفها. جرب الروابط التالية:
          </p>
          <div style={{
            display: 'flex', gap: 12, justifyContent: 'center',
            flexWrap: 'wrap', marginBottom: 24
          }}>
            <Link to="/" className="btn btn-primary">الصفحة الرئيسية</Link>
            <Link to="/products" className="btn btn-outline">جميع المنتجات</Link>
            <Link to="/track-order" className="btn btn-outline">تتبع طلبك</Link>
          </div>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            أو <Link to="/products" style={{ color: 'var(--accent)', fontWeight: 700, textDecoration: 'underline' }}>ابحث في المنتجات</Link>
          </p>
        </div>
      } />
    </Routes>
    </ErrorBoundary>
  );
}
