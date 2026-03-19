import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useProducts } from '../hooks/useProducts';
import { useScrollReveal } from '../hooks/useScrollReveal';
import OptimizedImage from '../components/OptimizedImage';
import s from '../styles/Home.module.css'; // Reusing the established grid styles

export default function Categories() {
  const { categories: rawCategories } = useProducts();
  useScrollReveal();

  const categories = useMemo(() => {
    return [...rawCategories].sort((a, b) => (a.order || 99) - (b.order || 99));
  }, [rawCategories]);

  return (
    <>
      <Helmet>
        <title>نقشة | جميع الفئات</title>
        <meta name="description" content="تصفح جميع فئات المنتجات المتاحة في متجر نقشة." />
      </Helmet>

      <div className="container" style={{ paddingTop: '3rem', paddingBottom: '5rem', minHeight: '60vh' }}>
        <h1 className="section-title text-center" style={{ marginBottom: '3rem' }}>جميع الفئات</h1>
        
        <div className={s.catGrid}>
          {categories.map((cat, i) => {
            const categorySlug = cat.id || cat.docId;
            const displayName = cat.name || categorySlug;
            return (
              <Link to={`/products/${categorySlug}`} key={categorySlug} className={`${s.catCard} reveal reveal-delay-${(i % 5) + 1}`}>
                <div className={s.catImgWrap}>
                  <OptimizedImage src={cat.image} categoryId={categorySlug} alt={displayName} />
                  <div className={s.catOverlay} />
                </div>
                <h3>{displayName}</h3>
              </Link>
            );
          })}
        </div>
      </div>
    </>
  );
}
