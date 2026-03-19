import { memo, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useWishlist } from '../context/WishlistContext';
import { useCart } from '../context/CartContext';
import { notify } from './AppNotification';
import { formatPrice } from '../utils/format';
import { useProducts } from '../hooks/useProducts';
import OptimizedImage from './OptimizedImage';
import s from '../styles/ProductCard.module.css';

const ProductCard = memo(function ProductCard({ product, inventory = {} }) {
  const { toggleItem, isWishlisted } = useWishlist();
  const { addItem } = useCart();
  const { colorsRegistry } = useProducts(); // Inject color hex mapping
  const wishlisted = isWishlisted(product.id);

  // Calculate shared stock and available variants from global inventory
  const { totalStock, availableSizes, availableColors } = useMemo(() => {
    const sizes = new Set();
    const colors = new Set();
    let stockCount = 0;

    Object.values(inventory).forEach(item => {
      if (item.category === product.category && item.stock > 0) {
        stockCount += item.stock;
        if (item.size) sizes.add(item.size);
        if (item.color) colors.add(item.color);
      }
    });

    const sizeOrder = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "One Size"];
    return {
      totalStock: stockCount,
      availableSizes: Array.from(sizes).sort((a, b) => {
        const idxA = sizeOrder.indexOf(a);
        const idxB = sizeOrder.indexOf(b);
        if (idxA === -1 && idxB === -1) return a.localeCompare(b);
        if (idxA === -1) return 1;
        if (idxB === -1) return -1;
        return idxA - idxB;
      }),
      availableColors: Array.from(colors).sort()
    };
  }, [product.category, inventory]);

  const outOfStock = totalStock <= 0;

  const handleQuickAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    // Find first available variant for this category
    const firstAvailable = Object.values(inventory).find(
      item => item.category === product.category && item.stock > 0
    );

    if (!firstAvailable) {
      notify('هذا المنتج غير متوفر حالياً');
      return;
    }

    addItem(product, 1, firstAvailable.size, firstAvailable.color);
    notify('تمت إضافة المنتج إلى العربة');
  };

  return (
    <div className={`${s.card} ${outOfStock ? s.outOfStock : ''}`}>
      {/* Badges */}
      <div className={s.badgeWrap}>
        {outOfStock && <span className={s.soldOutBadge}>نفذت الكمية</span>}
        {!outOfStock && totalStock > 0 && totalStock <= 5 && (
          <span className={s.lowStockBadge}>باقي {totalStock} فقط</span>
        )}
        {product.isNew && !outOfStock && <span className={s.newBadge}>جديد</span>}
        {product.isOffer && !outOfStock && <span className={s.offerBadge}>عرض</span>}
      </div>

      {/* Wishlist */}
      <button
        className={s.wishBtn}
        onClick={() => toggleItem(product)}
        aria-label={wishlisted ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
      >
        <i className={`${wishlisted ? 'fas' : 'far'} fa-heart`} />
      </button>

      {/* Image with WebP */}
      <Link to={`/product/${product.id}`} className={s.imageWrap}>

        <OptimizedImage 
          src={product.image} 
          categoryId={product.category}
          alt={product.name} 
          style={{ objectFit: 'contain' }}
        />
        <div className={s.imgOverlay} />
        {!outOfStock ? (
          <button className={s.quickAdd} onClick={handleQuickAdd}>
            <i className="fas fa-cart-plus" style={{ marginLeft: 6 }} /> إضافة سريعة
          </button>
        ) : (
          <div className={s.soldOverlay}>نفذت الكمية</div>
        )}
      </Link>

      {/* Info */}
      <div className={s.info}>
        {(!outOfStock && (availableSizes.length > 0 || availableColors.length > 0)) && (
          <div className={s.variantsPreview}>
            {availableColors.length > 0 && (
              <div className={s.variantColors}>
                {availableColors.slice(0, 3).map(color => (
                  <div 
                    key={color} 
                    className={s.colorCircle} 
                    style={{ backgroundColor: colorsRegistry[color] || '#ccc' }}
                    title={color}
                  />
                ))}
                {(availableColors.length > 3 || availableSizes.length > 0) && (
                  <div className={s.colorCircle} style={{ background: 'transparent', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)' }}>+</div>
                )}
              </div>
            )}
            {availableSizes.length > 0 && (
              <div className={s.variantSizes}>
                {availableSizes.slice(0, 3).map(size => (
                  <div key={size} className={s.sizeCircle}>{size}</div>
                ))}
                {(availableSizes.length > 3 || availableColors.length > 0) && (
                   <div className={s.sizeCircle} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', fontSize: '1rem', minWidth: 'auto', padding: '0 4px' }}>+</div>
                )}
              </div>
            )}
          </div>
        )}

        <h3 className={s.name}>{product.name}</h3>
        <p className={s.price}>{formatPrice(product.price)}</p>
        <Link to={`/product/${product.id}`} className={s.viewBtn}>
          عرض المنتج
        </Link>
      </div>
    </div>
  );
});

export default ProductCard;
