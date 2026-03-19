import { useSearchParams, useNavigate, useParams } from 'react-router-dom';
import { useProducts } from '../hooks/useProducts';
import { useState, useMemo, useEffect, useRef } from 'react';
import { Helmet } from 'react-helmet-async';
import { db } from '../firebase';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import ProductCard from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/Skeleton';
import s from '../styles/Products.module.css';



export default function Products() {
  const { products, categories, inventory, colorsRegistry, loading } = useProducts();
  const [searchParams, setSearchParams] = useSearchParams();
  const { categorySlug } = useParams();
  const navigate = useNavigate();
  const [sort, setSort] = useState('default');
  const [isSortOpen, setIsSortOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [priceRange, setPriceRange] = useState({ min: 0, max: 2000 });
  const [selectedColors, setSelectedColors] = useState([]);
  const [selectedSizes, setSelectedSizes] = useState([]);
  const dropdownRef = useRef(null);

  const category = categorySlug || searchParams.get('category');
  const searchQuery = searchParams.get('search')?.toLowerCase() || '';



  // 1. Get products for the current category context
  const contextProducts = useMemo(() => {
    if (!category) return products;
    return products.filter(p => p.category === category);
  }, [products, category]);

  // 2. Calculate dynamic bounds from contextProducts, Categories, and GLOBAL INVENTORY
  const { allAvailableColors, allAvailableSizes, absoluteMinPrice, absoluteMaxPrice } = useMemo(() => {
    const colors = new Set();
    const sizes = new Set();
    let min = Infinity;
    let max = -Infinity;

    if (contextProducts.length === 0) {
      if (category) {
        const catObj = categories.find(c => (c.id || c.docId) === category);
        if (catObj && catObj.sizes && catObj.sizes.length > 0) {
          return { allAvailableColors: [], allAvailableSizes: catObj.sizes, absoluteMinPrice: 0, absoluteMaxPrice: 2000 };
        }
      }
      return { allAvailableColors: [], allAvailableSizes: [], absoluteMinPrice: 0, absoluteMaxPrice: 2000 };
    }

    contextProducts.forEach(p => {
      // Prices
      if (p.price < min) min = p.price;
      if (p.price > max) max = p.price;
    });

    // 1. Get products for the current category context
    const activeCategoryIds = new Set(contextProducts.map(p => p.category));
    if (category) activeCategoryIds.add(category);

    // 2. Color & Size Logic: Prioritize category associations from database
    activeCategoryIds.forEach(catId => {
      const catObj = categories.find(c => (c.id || c.docId) === catId);
      if (catObj) {
        if (catObj.sizes && catObj.sizes.length > 0) catObj.sizes.forEach(s => sizes.add(s));
        if (catObj.colors && catObj.colors.length > 0) catObj.colors.forEach(c => colors.add(c));
      }
    });

    // 3. Fallback to inventory if no specific sizes/colors defined for ACTIVE context
    if (sizes.size === 0) {
      Object.values(inventory).forEach(inv => {
        if (activeCategoryIds.has(inv.category) && inv.stock > 0) {
          if (inv.size) sizes.add(inv.size);
        }
      });
    }
    if (colors.size === 0) {
      Object.values(inventory).forEach(inv => {
        if (activeCategoryIds.has(inv.category) && inv.stock > 0) {
          if (inv.color) colors.add(inv.color);
        }
      });
    }

    const sizeOrder = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "One Size"];
    return {
      allAvailableColors: Array.from(colors).sort(),
      allAvailableSizes: Array.from(sizes).sort((a, b) => {
        const idxA = sizeOrder.indexOf(a);
        const idxB = sizeOrder.indexOf(b);
        if (idxA === -1 && idxB === -1) return a.localeCompare(b);
        if (idxA === -1) return 1;
        if (idxB === -1) return -1;
        return idxA - idxB;
      }),
      absoluteMinPrice: min === Infinity ? 0 : Math.floor(min),
      absoluteMaxPrice: max === -Infinity ? 2000 : Math.ceil(max)
    };
  }, [contextProducts, inventory, categories, category]);

  // 3. Sync priceRange and clear attribute selections when category or bounds change
  useEffect(() => {
    setPriceRange({ min: absoluteMinPrice, max: absoluteMaxPrice });
    setSelectedColors([]);
    setSelectedSizes([]);
  }, [category, absoluteMinPrice, absoluteMaxPrice]);

  // Sync local search with URL
  useEffect(() => {
    setLocalSearch(searchParams.get('search') || '');
  }, [searchParams]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsSortOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const sortedProducts = useMemo(() => {
    let result = [...products];

    if (category) {
      result = result.filter(p => p.category === category);
    }
    if (searchQuery) {
      result = result.filter(p => {
        const catObj = categories.find(c => (c.id || c.docId) === p.category);
        const descMatch = catObj?.description?.toLowerCase().includes(searchQuery) || false;
        return p.name.toLowerCase().includes(searchQuery) ||
               p.category.toLowerCase().includes(searchQuery) ||
               descMatch;
      });
    }

    // Advanced Filters
    result = result.filter(p => p.price >= priceRange.min && p.price <= priceRange.max);

    if (selectedColors.length > 0) {
      result = result.filter(p => {
        // A product is visible if ANY of its selected colors is in stock for its category
        return selectedColors.some(color => 
          Object.values(inventory).some(inv => 
            inv.category === p.category && inv.color === color && inv.stock > 0
          )
        );
      });
    }

    if (selectedSizes.length > 0) {
      result = result.filter(p => {
        // A product is visible if ANY of its selected sizes is in stock for its category
        return selectedSizes.some(size => 
          Object.values(inventory).some(inv => 
            inv.category === p.category && inv.size === size && inv.stock > 0
          )
        );
      });
    }

    switch (sort) {
      case 'price-low': result.sort((a, b) => a.price - b.price); break;
      case 'price-high': result.sort((a, b) => b.price - a.price); break;
      case 'newest': result.sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0)); break;
    }

    return result;
  }, [products, category, searchQuery, sort, priceRange, selectedColors, selectedSizes, inventory, categories]);

  const categoryNames = useMemo(() => {
    const map = {};
    categories.forEach(c => { 
      const categorySlug = c.id || c.docId;
      map[categorySlug] = c.name || categorySlug;
    });
    return map;
  }, [categories]);

  const title = searchQuery
    ? `نتائج البحث عن: ${searchQuery}`
    : category
      ? categoryNames[category] || 'منتجات'
      : 'جميع المنتجات';

  const sortOptions = [
    { value: 'default', label: 'الافتراضي' },
    { value: 'price-low', label: 'السعر: من الأقل للأعلى' },
    { value: 'price-high', label: 'السعر: من الأعلى للأقل' },
    { value: 'newest', label: 'الأحدث' },
  ];

  const currentSortLabel = sortOptions.find(o => o.value === sort)?.label;

  const handleCategoryFilter = (catId) => {
    if (catId) {
      navigate(`/products/${catId}`);
    } else {
      navigate('/products');
    }
    setSort('default');
  };

  const handleInlineSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams(searchParams);
    if (localSearch.trim()) {
      params.set('search', localSearch.trim());
      params.delete('category');
    } else {
      params.delete('search');
    }
    setSearchParams(params);
  };

  if (loading) return (
    <section className={s.section}>
      <div className="container">
        <div style={{ height: 40, width: 200, background: '#f0f0f0', borderRadius: 8, marginBottom: 24 }} />
        <ProductGridSkeleton count={8} />
      </div>
    </section>
  );

  return (
    <section className={s.section}>
      <Helmet>
        <title>{`نقشة | ${title}`}</title>
        <meta name="description" content={`تشكيلة مميزة من ${title} بجودة عالية وتصميمات مصرية أصيلة. شحن لكل مصر.`} />
      </Helmet>
      {isSortOpen && <div className={s.globalOverlay} onClick={() => setIsSortOpen(false)} />}
      
      <div className="container">
        <h1 className={`${s.title} section-title`}>{title}</h1>

        {/* Category Filter Pills */}
        <div className={s.categoryPills}>
          <button
            className={`${s.pill} ${!category ? s.pillActive : ''}`}
            onClick={() => handleCategoryFilter(null)}
          >
            الكل
          </button>
          {categories.map(cat => {
            const categorySlug = cat.id || cat.docId;
            const displayName = cat.name || categorySlug;
            return (
              <button
                key={cat.docId || cat.id}
                className={`${s.pill} ${category === categorySlug ? s.pillActive : ''}`}
                onClick={() => handleCategoryFilter(categorySlug)}
              >
                {displayName}
              </button>
            );
          })}
        </div>

        {/* Search + Sort Bar */}
        <div className={s.filterBar}>
          <div className={s.rightBar}>
            <button 
              className={`${s.filterToggle} ${showFilters ? s.filterToggleActive : ''}`}
              onClick={() => setShowFilters(!showFilters)}
            >
              <i className="fas fa-filter" />
              <span>تصفية</span>
            </button>

            <form onSubmit={handleInlineSearch} className={s.inlineSearch}>
              <input
                type="text"
                placeholder="ابحث في المنتجات..."
                value={localSearch}
                onChange={e => setLocalSearch(e.target.value)}
                className={s.searchInput}
              />
              <button type="submit" className={s.searchBtn} aria-label="بحث">
                <i className="fas fa-search" />
              </button>
            </form>
          </div>

          <div className={s.customDropdown} ref={dropdownRef}>
            <div 
              className={s.dropdownHeader} 
              onClick={() => setIsSortOpen(!isSortOpen)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setIsSortOpen(!isSortOpen); }
                if (e.key === 'Escape') setIsSortOpen(false);
                if (e.key === 'ArrowDown') { e.preventDefault(); setIsSortOpen(true); }
              }}
              role="button"
              tabIndex={0}
              aria-expanded={isSortOpen}
              aria-haspopup="listbox"
              aria-label="ترتيب المنتجات"
            >
              <span>{currentSortLabel}</span>
              <i className={`fas fa-chevron-down ${isSortOpen ? s.rotate : ''}`} />
            </div>

            {isSortOpen && (
              <div className={s.dropdownMenu} role="listbox">
                {sortOptions.map((opt, idx) => (
                  <div 
                    key={opt.value} 
                    className={`${s.menuItem} ${sort === opt.value ? s.menuItemActive : ''}`}
                    onClick={() => {
                      setSort(opt.value);
                      setIsSortOpen(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSort(opt.value); setIsSortOpen(false); }
                      if (e.key === 'Escape') setIsSortOpen(false);
                      if (e.key === 'ArrowDown' && idx < sortOptions.length - 1) {
                        e.preventDefault();
                        e.target.nextElementSibling?.focus();
                      }
                      if (e.key === 'ArrowUp' && idx > 0) {
                        e.preventDefault();
                        e.target.previousElementSibling?.focus();
                      }
                    }}
                    role="option"
                    tabIndex={0}
                    aria-selected={sort === opt.value}
                  >
                    {opt.label}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Advanced Filter Panel */}
        {showFilters && (
          <div className={s.filterPanel}>
            {/* Price Range */}
            <div>
              <h4 className={s.filterGroupTitle}><i className="fas fa-coins" /> السعر (ج.م)</h4>
              <div className={s.priceInputs}>
                <input 
                  type="number" 
                  placeholder="من" 
                  className={s.priceInput} 
                  value={priceRange.min}
                  onChange={e => setPriceRange({ ...priceRange, min: Number(e.target.value) })}
                />
                <span>-</span>
                <input 
                  type="number" 
                  placeholder="إلى" 
                  className={s.priceInput} 
                  value={priceRange.max}
                  onChange={e => setPriceRange({ ...priceRange, max: Number(e.target.value) })}
                />
              </div>
            </div>

            {/* Colors */}
            <div>
              <h4 className={s.filterGroupTitle}><i className="fas fa-palette" /> الألوان</h4>
              <div className={s.filterOptions}>
                {allAvailableColors.map(color => (
                  <div 
                    key={color} 
                    className={`${s.filterCheck} ${selectedColors.includes(color) ? s.filterCheckActive : ''}`}
                    onClick={() => {
                      if (selectedColors.includes(color)) {
                        setSelectedColors(selectedColors.filter(c => c !== color));
                      } else {
                        setSelectedColors([...selectedColors, color]);
                      }
                    }}
                  >
                    <div className={s.colorSwatch} style={{ background: colorsRegistry[color] || '#ccc' }} />
                    {color}
                  </div>
                ))}
              </div>
            </div>

            {/* Sizes */}
            <div>
              <h4 className={s.filterGroupTitle}><i className="fas fa-ruler-combined" /> المقاسات</h4>
              <div className={s.filterOptions}>
                {allAvailableSizes.map(size => (
                  <div 
                    key={size} 
                    className={`${s.filterCheck} ${selectedSizes.includes(size) ? s.filterCheckActive : ''}`}
                    onClick={() => {
                      if (selectedSizes.includes(size)) {
                        setSelectedSizes(selectedSizes.filter(s => s !== size));
                      } else {
                        setSelectedSizes([...selectedSizes, size]);
                      }
                    }}
                  >
                    {size}
                  </div>
                ))}
              </div>
            </div>

            {/* Clear All */}
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button 
                className="btn btn-sm btn-outline" 
                style={{ width: '100%' }}
                onClick={() => {
                  setPriceRange({ min: absoluteMinPrice, max: absoluteMaxPrice });
                  setSelectedColors([]);
                  setSelectedSizes([]);
                }}
              >
                مسح التصفيات
              </button>
            </div>
          </div>
        )}

        {/* Product Count */}
        <p className={s.productCount}>
          عرض <strong>{sortedProducts.length}</strong> منتج
          {searchQuery && (
            <button 
              className={s.clearSearch} 
              onClick={() => { setLocalSearch(''); setSearchParams({}); }}
            >
              <i className="fas fa-times" /> مسح البحث
            </button>
          )}
        </p>

        {sortedProducts.length === 0 ? (
          <div className={s.emptyState}>
            <i className="fas fa-box-open" style={{ fontSize: '3rem', color: 'var(--accent)', marginBottom: 16, opacity: 0.5 }} />
            <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: 8 }}>
              {searchQuery ? 'لا توجد نتائج' : 'لا توجد منتجات في هذه الفئة'}
            </h3>
            <p style={{ color: 'var(--text-light)', marginBottom: 20, fontSize: '0.95rem' }}>
              {searchQuery 
                ? `لم نجد منتجات تطابق "${searchQuery}". جرب كلمات بحث مختلفة.`
                : 'سيتم إضافة منتجات جديدة قريباً. تصفح الفئات الأخرى.'
              }
            </p>
            <button className="btn btn-outline" onClick={() => { setLocalSearch(''); setSearchParams({}); }}>
              عرض جميع المنتجات
            </button>
          </div>
        ) : (
          <div className={s.productsGrid}>
            {sortedProducts.map(product => (
              <ProductCard key={product.id} product={product} inventory={inventory} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
