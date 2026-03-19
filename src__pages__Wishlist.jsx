import { Link } from 'react-router-dom';
import { useWishlist } from '../context/WishlistContext';
import ProductCard from '../components/ProductCard';
import { useProducts } from '../hooks/useProducts';
import { Helmet } from 'react-helmet-async';

export default function Wishlist() {
  const { wishlist } = useWishlist();
  const { products, inventory } = useProducts();

  const wishlistProducts = wishlist
    .map(w => products.find(p => p.id === w.id))
    .filter(Boolean);

  if (wishlistProducts.length === 0) {
    return (
      <section className="container text-center" style={{ padding: '5rem 0' }}>
        <Helmet>
          <title>نقشة | قائمة الأمنيات</title>
          <meta name="robots" content="noindex" />
        </Helmet>

        <i
          className="fas fa-heart-broken"
          style={{
            fontSize: '3rem',
            color: 'var(--accent)',
            marginBottom: 16,
            display: 'block',
            opacity: 0.5
          }}
        />
        <h2 style={{ fontSize: '1.3rem', fontWeight: 700, marginBottom: 8 }}>
          قائمة الأمنيات فارغة
        </h2>
        <p
          style={{
            fontSize: '0.95rem',
            color: 'var(--text-light)',
            marginBottom: 24,
            maxWidth: 400,
            margin: '0 auto 24px'
          }}
        >
          أضف المنتجات التي تعجبك إلى قائمة أمنياتك بالضغط على أيقونة القلب.
        </p>
        <Link to="/products" className="btn btn-primary btn-lg">
          تصفح المنتجات
        </Link>
      </section>
    );
  }

  return (
    <section style={{ padding: '40px 0 60px' }}>
      <Helmet>
        <title>{`نقشة | قائمة الأمنيات (${wishlistProducts.length})`}</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      <div className="container">
        <h1 className="section-title">{`قائمة الأمنيات (${wishlistProducts.length})`}</h1>
        <div className="grid grid-4">
          {wishlistProducts.map(product => (
            <ProductCard key={product.id} product={product} inventory={inventory} />
          ))}
        </div>
      </div>
    </section>
  );
}