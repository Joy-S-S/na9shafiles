import { useState, memo } from 'react';

/**
 * OptimizedImage component with WebP support, width/height for CLS prevention,
 * lazy loading, and blur-up fade-in effect.
 * 
 * Usage:
 *   <OptimizedImage src="/images/photo.jpg" alt="Description" width={400} height={500} />
 * 
 * How it works:
 * - If src is a local path (e.g., /images/photo.jpg), it tries to load the .webp version first
 *   (e.g., /images/photo.webp) via the <picture> element's <source> tag.
 * - If no .webp exists, the browser falls back to the original format.
 * - If src is a remote URL (Firebase Storage, etc.), it loads as-is.
 * - Always sets width/height to prevent CLS (Cumulative Layout Shift).
 */
const OptimizedImage = memo(function OptimizedImage({
  src,
  alt,
  width,
  height,
  className = '',
  style = {},
  loading = 'lazy',
  categoryId, // New prop for category-aware fixes
  ...rest
}) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  const isRemote = src?.startsWith('http');
  let normalizedSrc = src;

  if (!isRemote) {
    // 1. Remove accidental double slashes or extra leading slashes
    let path = (src || '').replace(/^\/+/, '');
    
    // 2. Map legacy 'categories/' path to 'images/'
    const isLegacyCategory = path.startsWith('categories/');
    if (isLegacyCategory) {
      path = path.replace(/^categories\//, 'images/');
    }
    
    // 3. Category-Aware Specific Fixes (Fallbacks/Overrides)
    const isCategoryGeneric = path === '' || isLegacyCategory || path.includes('category-') || path.includes('categories/');
    if (isCategoryGeneric && categoryId) {
      const slug = categoryId;
      if (slug === 'backpacks') path = 'images/backpacks.webp';
      else if (slug === 'tote-bags') path = 'images/tote-bags.webp';
      else if (slug === 'hoodies') path = 'images/hoodie-category.webp';
      else if (slug === 'Pouches' || slug.toLowerCase() === 'pouches') path = 'images/Pouches.webp';
      else if (slug === 'long-sleeves') path = 'images/long-category.webp';
    }

    // 4. Ensure it starts with a single leading slash and uses images folder if not specified
    if (path && !path.startsWith('images/') && !path.startsWith('Products/') && !path.includes('/')) {
        path = `images/${path}`;
    }
    
    if (path) {
      normalizedSrc = `/${path}`;
    } else {
      normalizedSrc = src; // keep as is if still empty
    }
  }

  // Generate WebP path from local images
  const webpSrc = !isRemote && normalizedSrc
    ? normalizedSrc.replace(/\.(jpe?g|png)$/i, '.webp')
    : null;

  const imgStyle = {
    transition: 'opacity 0.3s ease',
    opacity: loaded ? 1 : 0,
    width: style.width || width || '100%',
    height: style.height || height || 'auto',
    objectFit: style.objectFit || 'cover',
    ...style,
  };

  const handleLoad = () => setLoaded(true);
  const handleError = () => {
    setError(true);
    setLoaded(true); // still show even if broken
  };

  // If WebP version is available for local images, use <picture>
  if (webpSrc && webpSrc !== normalizedSrc && !error) {
    return (
      <picture>
        <source srcSet={webpSrc} type="image/webp" />
        <img
          src={normalizedSrc}
          alt={alt}
          width={width}
          height={height}
          loading={loading}
          decoding="async"
          className={className}
          style={imgStyle}
          onLoad={handleLoad}
          onError={handleError}
          {...rest}
        />
      </picture>
    );
  }

  return (
    <img
      src={normalizedSrc || src}
      alt={alt}
      width={width}
      height={height}
      loading={loading}
      decoding="async"
      className={className}
      style={imgStyle}
      onLoad={handleLoad}
      onError={handleError}
      {...rest}
    />
  );
});

export default OptimizedImage;
