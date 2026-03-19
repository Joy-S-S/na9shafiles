import { useParams, Link } from 'react-router-dom';
import { useState, useEffect, useRef, useMemo } from 'react';
import { useProducts } from '../hooks/useProducts';
import { useCart } from '../context/CartContext';
import { db } from '../firebase';
import { collection, getDocs } from 'firebase/firestore';
import { getVariantId, getVariantStock } from '../services/inventory';
import { notify } from '../components/AppNotification';
import { formatPrice } from '../utils/format';
import { Helmet } from 'react-helmet-async';
import ProductCard from '../components/ProductCard';
import s from '../styles/ProductDetails.module.css';

export default function ProductDetails() {
  const { id } = useParams();
  const { products, categories, inventory, colorsRegistry, loading } = useProducts();
  const { cart, addItem } = useCart();

  const [product, setProduct] = useState(null);
  const [mainImg, setMainImg] = useState('');
  const [currentImgIndex, setCurrentImgIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [isColorDropdownOpen, setIsColorDropdownOpen] = useState(false);
  const [isSizeDropdownOpen, setIsSizeDropdownOpen] = useState(false);
  const [activeBottomTab, setActiveBottomTab] = useState('details'); // New tab state
  const [variantStock, setVariantStock] = useState(null);
  const [zoomStyle, setZoomStyle] = useState({ transform: 'scale(1)', transformOrigin: 'center' });
  const colorDropdownRef = useRef(null);
  const sizeDropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (colorDropdownRef.current && !colorDropdownRef.current.contains(e.target)) {
        setIsColorDropdownOpen(false);
      }
      if (sizeDropdownRef.current && !sizeDropdownRef.current.contains(e.target)) {
        setIsSizeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (products.length) {
      const found = products.find(p => String(p.id) === id);
      if (found) {
        setProduct(found);
        setMainImg(found.image?.startsWith('http') ? found.image : `/${found.image}`);
        setSelectedSize('');
        setSelectedColor('');
        setVariantStock(null);
      }
    }
  }, [products, id]);

  // Fetch variant stock when size/color changes
  useEffect(() => {
    const fetchStock = async () => {
      if (product && selectedSize && selectedColor) {
        try {
          const s = await getVariantStock(product.category, selectedSize, selectedColor);
          setVariantStock(s);
        } catch (err) {
          console.error("Error fetching variant stock:", err);
        }
      } else {
        setVariantStock(null);
      }
    };
    fetchStock();
  }, [product, selectedSize, selectedColor]);

  // 1. Dynamic attribute extraction from CATEGORY SETTINGS or GLOBAL INVENTORY
  const { categorySizes, categoryColors } = useMemo(() => {
    if (!product) return { categorySizes: [], categoryColors: [] };
    
    // Find category in the settings
    const catObj = categories.find(c => (c.id || c.docId) === product.category);
    
    let sizes = new Set();
    const colors = new Set();

    // Use defined sizes if available
    if (catObj && catObj.sizes && catObj.sizes.length > 0) {
      catObj.sizes.forEach(s => sizes.add(s));
    } else {
      // Fallback: Extract from inventory if no sizes defined for category
      Object.values(inventory).forEach(item => {
        if (item.category === product.category) {
          if (item.size) sizes.add(item.size);
        }
      });
    }

    // Use defined colors if available, otherwise fallback to inventory
    if (catObj && catObj.colors && catObj.colors.length > 0) {
      catObj.colors.forEach(c => colors.add(c));
    } else {
      Object.values(inventory).forEach(item => {
        if (item.category === product.category) {
          if (item.color) colors.add(item.color);
        }
      });
    }

    const sizeOrder = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "One Size"];
    return {
      categorySizes: Array.from(sizes).sort((a, b) => {
        const idxA = sizeOrder.indexOf(a);
        const idxB = sizeOrder.indexOf(b);
        if (idxA === -1 && idxB === -1) return a.localeCompare(b);
        if (idxA === -1) return 1;
        if (idxB === -1) return -1;
        return idxA - idxB;
      }),
      categoryColors: Array.from(colors).sort()
    };
  }, [product, inventory, categories]);

  // 2. Randomized Related Products (Shuffled once per product load)
  const shuffledRelated = useMemo(() => {
    if (!product || !products.length) return [];
    return products
      .filter(p => p.category === product.category && p.id !== product.id)
      .sort(() => 0.5 - Math.random())
      .slice(0, 4);
  }, [product, products]);

  if (loading) return <div className="page-loader"><div className="spinner" /></div>;
  if (!product) return <div className="container text-center" style={{ padding: '5rem 0' }}><p>لم يتم العثور على المنتج</p></div>;

  const catObj = categories.find(c => (c.id || c.docId) === product.category);
  const sizeChart = catObj?.sizeChart || '';
  const activeDesc = catObj?.description || product?.description || '';
  const activeDetails = (catObj?.details && catObj.details.length > 0) ? catObj.details : (product?.details || []);

  const altImages = (product.altImages || product.gallery || []).filter(Boolean);
  const allImages = [product.image, ...altImages].filter(Boolean);

  const handleSizeChange = (size) => {
    setSelectedSize(size);
    setIsSizeDropdownOpen(false);
    
    // Find all colors available for this size in global inventory
    const availableColors = Object.values(inventory)
      .filter(item => item.category === product.category && item.size === size && item.stock > 0)
      .map(item => item.color);

    if (selectedColor && availableColors.includes(selectedColor)) {
      handleColorChange(selectedColor);
    } else {
      const nextColor = availableColors[0] || '';
      handleColorChange(nextColor);
    }
  };

  const handleMouseMove = (e) => {
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    // Use clientX/Y to stay within the element bounds properly
    const x = ((e.clientX - left) / width) * 100;
    const y = ((e.clientY - top) / height) * 100;
    setZoomStyle({
      transformOrigin: `${x}% ${y}%`,
      transform: 'scale(1.5)'
    });
  };

  const handleMouseLeave = () => {
    setZoomStyle({ transform: 'scale(1)', transformOrigin: 'center' });
  };

  const handleColorChange = (colorName) => {
    setSelectedColor(colorName);
    setIsColorDropdownOpen(false);
    // Dynamic Image Switching in carousel
    if (product.colorImages && product.colorImages[colorName]) {
      const colorImgPath = product.colorImages[colorName];
      const foundIdx = allImages.findIndex(img => img === colorImgPath);
      if (foundIdx !== -1) {
        setCurrentImgIndex(foundIdx);
      } else {
        // Fallback: if not in gallery, force set mainImg (carousel will reflect this)
        setMainImg(`/${colorImgPath}`);
      }
    }
  };

  const nextImg = () => {
    setCurrentImgIndex((prev) => (prev + 1) % allImages.length);
  };

  const prevImg = () => {
    setCurrentImgIndex((prev) => (prev - 1 + allImages.length) % allImages.length);
  };

  const handleAddToCart = () => {
    if (selectedSize && selectedColor && variantStock !== null && variantStock <= 0) {
      notify('عذراً، هذا المقاس/اللون غير متوفر حالياً');
      return;
    }
    if (!selectedSize || !selectedColor) {
      notify('الرجاء اختيار المقاس واللون أولاً');
      return;
    }

    const uniqueId = `${product.id}-${selectedSize}-${selectedColor}`;
    const existingItem = cart.find(i => i.uniqueId === uniqueId);
    const currentCartQty = existingItem ? existingItem.quantity : 0;
    
    if (variantStock !== null && (currentCartQty + quantity) > variantStock) {
      if (currentCartQty >= variantStock) {
        notify(`الكمية المتاحة في المخزن (${variantStock})، ولديك هذه الكمية بالفعل في العربة!`);
        return;
      }
      
      const diff = variantStock - currentCartQty;
      notify(`يمكنك إضافة ${diff} فقط. الكمية المتاحة (${variantStock})، ولديك (${currentCartQty}) في العربة.`);
      addItem({ ...product, maxStock: variantStock }, diff, selectedSize, selectedColor);
      return;
    }

    addItem({ ...product, maxStock: variantStock }, quantity, selectedSize, selectedColor);
    notify('تمت إضافة المنتج إلى العربة');
  };

  const hasAnyAvailableVariant = Object.values(inventory).some(
    item => item.category === product.category && item.stock > 0
  );

  return (
    <section className={s.section}>
      {product && (
        <Helmet>
          <title>{`نقشة | ${product.name}`}</title>
          <meta name="description" content={activeDesc || `اشتري ${product.name} بجودة عالية من نقشة. قطن مصري 100%.`} />
          <meta property="og:title" content={`نقشة | ${product.name}`} />
          <meta property="og:image" content={product.image?.startsWith('http') ? product.image : `https://na9sha.com/${product.image}`} />
          <meta property="og:description" content={activeDesc} />
          <meta property="og:type" content="product" />
          <meta property="og:url" content={`https://na9sha.com/product/${product.id}`} />
          <meta name="twitter:card" content="summary_large_image" />
          <meta name="twitter:title" content={`نقشة | ${product.name}`} />
          <meta name="twitter:description" content={activeDesc || `اشتري ${product.name} من نقشة`} />
          <meta name="twitter:image" content={product.image?.startsWith('http') ? product.image : `https://na9sha.com/${product.image}`} />
          <link rel="canonical" href={`https://na9sha.com/product/${product.id}`} />
          <script type="application/ld+json">{JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Product",
            "name": product.name,
            "description": activeDesc,
            "image": product.image?.startsWith('http') ? product.image : `https://na9sha.com/${product.image}`,
            "brand": { "@type": "Brand", "name": "نقشة Na9sha" },
            "offers": {
              "@type": "Offer",
              "price": product.price,
              "priceCurrency": "EGP",
              "availability": "https://schema.org/InStock",
              "url": `https://na9sha.com/product/${product.id}`
            }
          })}</script>
        </Helmet>
      )}

      
      {/* Absolute Global Overlay - Exactly like Cart Sidebar */}
      {(isColorDropdownOpen || isSizeDropdownOpen) && (
        <div className={s.globalOverlay} onClick={() => {
          setIsColorDropdownOpen(false);
          setIsSizeDropdownOpen(false);
        }} />
      )}

      <div className="container">
        {/* Breadcrumb with Category */}
        <div className={s.breadcrumb}>
          <Link to="/">الرئيسية</Link>
          <span className={s.breadSep}>/</span>
          <Link to="/products">المتجر</Link>
          {product.category && (
            <>
              <span className={s.breadSep}>/</span>
              <Link to={`/products/${product.category}`}>
                {catObj ? catObj.name : product.category}
              </Link>
            </>
          )}
          <span className={s.breadSep}>/</span>
          <span>{product.name}</span>
        </div>

        <div className={s.layoutGrid}>
          {/* Gallery Carousel */}
          <div className={s.galleryCol}>
            <div className={s.carouselContainer}>
              <button className={`${s.carouselArrow} ${s.arrowLeft}`} onClick={nextImg} aria-label="Next">
                <i className="fas fa-chevron-left" />
              </button>
              
              <div 
                className={s.mainImageWrapper}
                onMouseMove={handleMouseMove}
                onMouseLeave={handleMouseLeave}
              >
                <img 
                  src={allImages[currentImgIndex]?.startsWith('http') ? allImages[currentImgIndex] : `/${allImages[currentImgIndex]}`} 
                  alt={`${product.name} - ${currentImgIndex + 1}`} 
                  className={s.carouselImg}
                  style={zoomStyle}
                />
              </div>

              <button className={`${s.carouselArrow} ${s.arrowRight}`} onClick={prevImg} aria-label="Previous">
                <i className="fas fa-chevron-right" />
              </button>

              <div className={s.dots}>
                {allImages.map((_, i) => (
                  <span 
                    key={i} 
                    className={`${s.dot} ${currentImgIndex === i ? s.dotActive : ''}`}
                    onClick={() => setCurrentImgIndex(i)}
                  />
                ))}
              </div>
            </div>
            
            <div className={s.thumbStrip}>
               {allImages.map((img, i) => (
                 <div 
                   key={i} 
                   className={`${s.thumbItem} ${currentImgIndex === i ? s.thumbItemActive : ''}`}
                   onClick={() => setCurrentImgIndex(i)}
                 >
                   <img src={img?.startsWith('http') ? img : `/${img}`} alt="" />
                 </div>
               ))}
            </div>
          </div>

          {/* Action Column */}
          <div className={s.actionCol}>
            <div className={s.headerGroup}>
              <h1 className={s.title}>{product.name}</h1>
              <div className={s.priceTag}>{formatPrice(product.price)}</div>
            </div>

            <div className={s.compactControls}>
              {/* Unified Size Dropdown */}
              <div className={s.controlItem}>
                <label>المقاس:</label>
                <div className={s.customDropdown} ref={sizeDropdownRef}>
                  <div 
                    className={s.dropdownHeader} 
                    onClick={() => setIsSizeDropdownOpen(!isSizeDropdownOpen)}
                  >
                    <span className={s.selectedDisplay}>{selectedSize || 'اختر المقاس'}</span>
                    <i className={`fas fa-chevron-down ${isSizeDropdownOpen ? s.rotate : ''}`} />
                  </div>
                  
                  {isSizeDropdownOpen && (
                    <div className={s.dropdownMenu}>
                      {categorySizes.map(size => {
                        const isAvailable = Object.values(inventory).some(
                          item => item.category === product.category && item.size === size && item.stock > 0
                        );
                        return (
                          <div 
                            key={size} 
                            className={`${s.menuItem} ${selectedSize === size ? s.menuItemActive : ''} ${!isAvailable ? s.menuItemInactive : ''}`}
                            onClick={() => isAvailable && handleSizeChange(size)}
                          >
                            <span>{size}</span>
                            {!isAvailable && <small style={{ marginRight: 'auto', opacity: 0.6, fontSize: '0.65rem' }}>(غير متوفر)</small>}
                          </div>
                        );
                      })}
                    </div>
                    )}
                  </div>
                </div>

              {/* Custom Color Dropdown */}
              <div className={s.controlItem} style={{ opacity: selectedSize ? 1 : 0.6 }}>
                <label>اللون:</label>
                <div 
                  className={`${s.customDropdown} ${!selectedSize ? s.disabledDropdown : ''}`} 
                  ref={colorDropdownRef}
                >
                  <div 
                    className={s.dropdownHeader} 
                    onClick={() => selectedSize && setIsColorDropdownOpen(!isColorDropdownOpen)}
                    style={{ cursor: selectedSize ? 'pointer' : 'not-allowed' }}
                  >
                    <div className={s.selectedDisplay}>
                      {selectedColor ? (
                        <>
                          <div 
                            className={s.colorSwatch} 
                            style={{ backgroundColor: colorsRegistry[selectedColor] || '#ccc' }} 
                          />
                          <span>{selectedColor}</span>
                        </>
                      ) : (
                        <span>{selectedSize ? 'اختر اللون' : 'اختر المقاس أولاً'}</span>
                      )}
                    </div>
                    <i className={`fas fa-chevron-down ${isColorDropdownOpen ? s.rotate : ''}`} />
                  </div>
                  
                  {isColorDropdownOpen && selectedSize && (
                    <div className={s.dropdownMenu}>
                      {categoryColors.map(colorName => {
                        const isAvailable = Object.values(inventory).some(
                          item => item.category === product.category && item.size === selectedSize && item.color === colorName && item.stock > 0
                        );
                        return (
                          <div 
                            key={colorName} 
                            className={`${s.menuItem} ${selectedColor === colorName ? s.menuItemActive : ''} ${!isAvailable ? s.menuItemInactive : ''}`}
                            onClick={() => isAvailable && handleColorChange(colorName)}
                          >
                            <div 
                              className={s.colorSwatch} 
                              style={{ backgroundColor: colorsRegistry[colorName] || '#ccc' }} 
                            />
                            <span>{colorName}</span>
                            {!isAvailable && <small style={{ marginRight: 'auto', opacity: 0.6, fontSize: '0.65rem' }}>(غير متوفر)</small>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Quantity */}
              <div className={s.controlItem}>
                <label>الكمية:</label>
                <div className={s.qtyPicker}>
                  <button onClick={() => setQuantity(q => Math.max(1, q - 1))}>-</button>
                  <input type="number" value={quantity} readOnly />
                  <button onClick={() => {
                    if (variantStock !== null && quantity >= variantStock) {
                      notify(`أقصى كمية متاحة لك هي ${variantStock}`);
                    } else {
                      setQuantity(q => q + 1);
                    }
                  }}>+</button>
                </div>
              </div>
            </div>

            <button 
              className={s.addBtn} 
              onClick={handleAddToCart}
              disabled={
                !hasAnyAvailableVariant ||
                (selectedSize && selectedColor && variantStock !== null && variantStock <= 0)
              }
            >
              <i className="fas fa-shopping-bag" style={{ marginLeft: 10 }} />
              {!hasAnyAvailableVariant
                ? 'نفذ المخزون'
                : (selectedSize && selectedColor && variantStock !== null && variantStock <= 0)
                  ? 'نفذت الكمية'
                  : 'أضف إلى العربة'}
            </button>
            
            {/* New Compact Tabs under Add to Cart */}
            <div className={s.bottomTabs}>
              <div className={s.tabsHeader}>
                <button 
                  className={`${s.bottomTabBtn} ${activeBottomTab === 'details' ? s.bottomTabBtnActive : ''}`} 
                  onClick={() => setActiveBottomTab('details')}
                >
                  التفاصيل
                </button>
                <button 
                  className={`${s.bottomTabBtn} ${activeBottomTab === 'shipping' ? s.bottomTabBtnActive : ''}`} 
                  onClick={() => setActiveBottomTab('shipping')}
                >
                  الشحن
                </button>
                {sizeChart && (
                  <button 
                    className={`${s.bottomTabBtn} ${activeBottomTab === 'sizechart' ? s.bottomTabBtnActive : ''}`} 
                    onClick={() => setActiveBottomTab('sizechart')}
                  >
                    المقاسات
                  </button>
                )}
              </div>
              
              <div className={s.tabsBody}>
                {activeBottomTab === 'details' && (
                  <div className={s.tabPane}>
                    <p className={s.compactDesc}>{activeDesc}</p>
                    {activeDetails?.length > 0 && (
                      <div className={s.detailedBullets}>
                        {activeDetails.map((d, i) => (
                          <div key={i} className={s.bulletPoint}><i className="fas fa-check" /> {d}</div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                
                {activeBottomTab === 'shipping' && (
                  <div className={s.tabPane}>
                    <div className={s.compactShipping}>
                      <div className={s.shippingItem}><i className="fas fa-shipping-fast" /> توصيل سريع خلال 3-5 أيام</div>
                      <div className={s.shippingItem}><i className="fas fa-undo" /> سياسة استرجاع مرنة خلال 14 يوم</div>
                    </div>
                  </div>
                )}
                
                {activeBottomTab === 'sizechart' && sizeChart && (
                  <div className={s.tabPane}>
                    <img src={sizeChart?.startsWith('http') ? sizeChart : sizeChart} className={s.inlineSizeChart} alt="Size Guide" />
                  </div>
                )}
              </div>

              {/* Share Buttons */}
              <div className={s.shareSection}>
                <span className={s.shareLabel}>مشاركة:</span>
                <div className={s.shareButtons}>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(product.name + ' - ' + 'https://na9sha.com/product/' + product.id)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={s.shareBtn}
                    style={{ background: '#25d366' }}
                    aria-label="مشاركة عبر واتساب"
                  >
                    <i className="fab fa-whatsapp" />
                  </a>
                  <a
                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent('https://na9sha.com/product/' + product.id)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={s.shareBtn}
                    style={{ background: '#1877f2' }}
                    aria-label="مشاركة عبر فيسبوك"
                  >
                    <i className="fab fa-facebook-f" />
                  </a>
                  <button
                    className={s.shareBtn}
                    style={{ background: 'var(--primary)' }}
                    aria-label="نسخ الرابط"
                    onClick={() => {
                      navigator.clipboard.writeText(`https://na9sha.com/product/${product.id}`);
                      notify('تم نسخ الرابط!');
                    }}
                  >
                    <i className="fas fa-link" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Related Products */}
        {shuffledRelated.length > 0 && (
          <div className={s.relatedSection}>
            <h2 className={s.relatedTitle}>منتجات مشابهة</h2>
            <div className={s.relatedGrid}>
              {shuffledRelated.map(p => (
                <ProductCard key={p.id} product={p} inventory={inventory} />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
