import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { auth, db } from '../firebase';
import { useProducts } from '../hooks/useProducts';
import s from '../styles/Navbar.module.css';

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState('');
  const { totalItems, setCartOpen } = useCart();
  const { wishlist } = useWishlist();
  const navigate = useNavigate();
  const [isBadgeAnimating, setIsBadgeAnimating] = useState(false);
  const [user, setUser] = useState(null);
  const { categories: rawCategories } = useProducts();

  const categories = [...rawCategories].sort((a, b) => (a.order || 99) - (b.order || 99));

  useEffect(() => {
    const unsub = auth.onAuthStateChanged(u => setUser(u));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (totalItems > 0) {
      setIsBadgeAnimating(true);
      const timer = setTimeout(() => setIsBadgeAnimating(false), 300);
      return () => clearTimeout(timer);
    }
  }, [totalItems]);

  // Block page scroll when mobile menu is open
  useEffect(() => {
    if (menuOpen) {
      document.body.classList.add('no-scroll');
    } else {
      document.body.classList.remove('no-scroll');
    }
    return () => document.body.classList.remove('no-scroll');
  }, [menuOpen]);

  // Auto-close menu on desktop resize
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 1200) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (search.trim()) {
      navigate(`/products?search=${encodeURIComponent(search.trim())}`);
      setSearch('');
      setMenuOpen(false);
    }
  };

  const navItems = [
    { path: '/', label: 'الرئيسية' },
    ...categories
      .filter(c => c.showInNavbar !== false)
      .map(c => {
        const categorySlug = c.id || c.docId;
        const label = c.name || categorySlug;
        
        return { 
          path: `/products/${categorySlug}`, 
          label: label, 
          id: c.docId || c.id 
        };
      }),
    { path: '/track-order', label: 'تتبع طلبك' },
    { path: '/#contact', label: 'تواصل معنا', isContact: true },
  ];

  const handleContactClick = (e) => {
    e.preventDefault();
    const scrollToContact = () => {
      const el = document.getElementById('contact');
      if (el) {
        const offset = 120; // Header(72) + Ticker(36) + Buffer
        const bodyRect = document.body.getBoundingClientRect().top;
        const elementRect = el.getBoundingClientRect().top;
        const elementPosition = elementRect - bodyRect;
        const offsetPosition = elementPosition - offset;

        window.scrollTo({
          top: offsetPosition,
          behavior: 'smooth'
        });
      }
    };
    if (window.location.pathname !== '/') {
      navigate('/');
      setTimeout(scrollToContact, 300);
    } else {
      scrollToContact();
    }
  };

  return (
    <>
      <nav className={s.navbar}>
        <div className={s.inner}>
          <Link to="/" className={s.logo}>
            <img src="/images/logo.webp" alt="نقشة" />
          </Link>

          <div className={s.navLinks}>
            {navItems.map(item => (
              <Link key={item.id || item.path} to={item.path}
                onClick={item.isContact ? handleContactClick : undefined}
              >{item.label}</Link>
            ))}
          </div>

          <div className={s.actions}>
            <form className={s.searchForm} onSubmit={handleSearch}>
              <input
                type="text"
                className={s.searchInput}
                placeholder="بحث..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              <button type="submit" className={s.searchBtn} aria-label="بحث">
                <i className="fas fa-search" />
              </button>
            </form>

            <Link to="/wishlist" className={s.iconBtn} aria-label="قائمة الأمنيات">
              <i className="far fa-heart" />
              {wishlist.length > 0 && (
                <span className={`${s.iconBadge} badge badge-danger`}>{wishlist.length}</span>
              )}
            </Link>

            <button onClick={() => setCartOpen(true)} className={`${s.iconBtn} ${isBadgeAnimating ? s.bump : ''}`} aria-label="سلة التسوق">
              <i className="fas fa-shopping-cart" />
              {totalItems > 0 && (
                <span className={`${s.iconBadge} badge badge-success`}>{totalItems}</span>
              )}
            </button>

            <Link to={user ? "/profile" : "/login"} className={s.iconBtn} aria-label="حسابي">
              <i className={user ? "fas fa-user-check" : "far fa-user"} />
              {user && <span className={s.userDot} />}
            </Link>

            <button className={s.hamburger} onClick={() => setMenuOpen(true)} aria-label="القائمة">
              <i className="fas fa-bars" />
            </button>
          </div>
        </div>
      </nav>
      <div className={s.spacer} />

      {/* Mobile menu */}
      <div className={`${s.mobileOverlay} ${menuOpen ? s.open : ''}`} onClick={() => setMenuOpen(false)} />
      <div className={`${s.mobileMenu} ${menuOpen ? s.open : ''}`}>
        <button className={s.closeBtn} onClick={() => setMenuOpen(false)} aria-label="إغلاق القائمة">
          <i className="fas fa-times" />
        </button>
        {/* Mobile Search */}
        <form onSubmit={handleSearch} className={s.mobileSearch}>
          <input
            type="text"
            placeholder="ابحث عن منتجات..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <button type="submit" aria-label="بحث">
            <i className="fas fa-search" />
          </button>
        </form>
        {navItems.map(item => (
          <Link key={item.path} to={item.path} onClick={(e) => {
            setMenuOpen(false);
            if (item.isContact) handleContactClick(e);
          }}>
            {item.label}
          </Link>
        ))}
        <Link to={user ? "/profile" : "/login"} className={s.mobileAccount} onClick={() => setMenuOpen(false)}>
          <i className={user ? "fas fa-user-check" : "far fa-user"} />
          <span>{user ? 'حسابي الشخصي' : 'تسجيل الدخول'}</span>
        </Link>
      </div>
    </>
  );
}
