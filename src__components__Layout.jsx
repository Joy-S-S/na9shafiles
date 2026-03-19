import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import CartSidebar from './CartSidebar';
import AppNotification from './AppNotification';
import BackToTop from './BackToTop';
import WhatsAppButton from './WhatsAppButton';
import { useCart } from '../context/CartContext';

export default function Layout() {
  const { isCartOpen, setCartOpen } = useCart();

  return (
    <>
      {/* Accessibility: Skip to main content link */}
      <a
        href="#main-content"
        className="skip-nav"
      >
        تخطي إلى المحتوى الرئيسي
      </a>
      <Navbar />
      <AppNotification />
      <CartSidebar isOpen={isCartOpen} onClose={() => setCartOpen(false)} />
      <main id="main-content" style={{ flex: 1 }}>
        <Outlet />
      </main>
      <Footer />
      <BackToTop />
      <WhatsAppButton phone="201101062305" />
    </>
  );
}
