import s from '../styles/Skeleton.module.css';

export function Skeleton({ width, height, radius = 8, style = {} }) {
  return (
    <div
      className={s.skeleton}
      style={{ width, height, borderRadius: radius, ...style }}
    />
  );
}

export function ProductCardSkeleton() {
  return (
    <div className={s.cardSkeleton}>
      <Skeleton width="100%" height={0} style={{ paddingBottom: '130%' }} radius={12} />
      <div className={s.cardInfo}>
        <Skeleton width="70%" height={16} radius={4} />
        <Skeleton width="40%" height={14} radius={4} />
        <Skeleton width="100%" height={36} radius={20} />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }) {
  return (
    <div className="grid grid-4">
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function ProductDetailsSkeleton() {
  return (
    <div className={s.detailsSkeleton}>
      <div className={s.detailsImage}>
        <Skeleton width="100%" height={0} style={{ paddingBottom: '115%' }} radius={16} />
      </div>
      <div className={s.detailsInfo}>
        <Skeleton width="60%" height={24} radius={6} />
        <Skeleton width="30%" height={20} radius={6} style={{ marginTop: 12 }} />
        <Skeleton width="100%" height={14} radius={4} style={{ marginTop: 20 }} />
        <Skeleton width="90%" height={14} radius={4} style={{ marginTop: 8 }} />
        <Skeleton width="45%" height={40} radius={8} style={{ marginTop: 24 }} />
        <Skeleton width="45%" height={40} radius={8} style={{ marginTop: 12 }} />
        <Skeleton width="100%" height={48} radius={25} style={{ marginTop: 24 }} />
      </div>
    </div>
  );
}
