import { useState, useEffect, useRef, useCallback } from 'react';
import s from '../styles/Carousel.module.css';

export default function AutoCarousel({ items, renderItem, interval = 3500 }) {
  const total = items.length;
  const [center, setCenter] = useState(0);
  const [shift, setShift] = useState(0);
  const [snapping, setSnapping] = useState(false); // true = suppress CSS transitions on slides
  const lockRef = useRef(false);
  const hoverRef = useRef(false);
  const centerRef = useRef(0);
  const trackRef = useRef(null);

  const getCount = () => (typeof window !== 'undefined' && window.innerWidth < 768 ? 3 : 5);
  const [count, setCount] = useState(getCount);
  useEffect(() => {
    const fn = () => setCount(getCount());
    window.addEventListener('resize', fn);
    return () => window.removeEventListener('resize', fn);
  }, []);

  const half = Math.floor(count / 2);
  const ci = useCallback((i) => ((i % total) + total) % total, [total]);

  const doSlide = useCallback((dir) => {
    if (lockRef.current) return;
    lockRef.current = true;
    setShift(dir);
  }, []);

  // When track transition ends, snap to new positions without slide animations
  const finish = useCallback((dir) => {
    if (!lockRef.current) return;
    // 1. Disable slide transitions
    setSnapping(true);
    // 2. Update center & reset shift in one batch
    const nc = ci(centerRef.current + dir);
    centerRef.current = nc;
    setCenter(nc);
    setShift(0);
    // 3. Re-enable transitions after browser has painted the new positions
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setSnapping(false);
        lockRef.current = false;
      });
    });
  }, [ci]);

  const onTrackTransitionEnd = useCallback((e) => {
    if (e.target !== trackRef.current) return;
    finish(shift);
  }, [shift, finish]);

  // Fallback timeout in case transitionEnd doesn't fire
  useEffect(() => {
    if (shift === 0) return;
    const t = setTimeout(() => finish(shift), 600);
    return () => clearTimeout(t);
  }, [shift, finish]);

  // Touch Handlers for mobile swipe
  const touchStartRef = useRef(null);

  const onTouchStart = (e) => {
    touchStartRef.current = e.touches[0].clientX;
  };

  const onTouchMove = (e) => {
    if (touchStartRef.current === null) return;
    const diff = touchStartRef.current - e.touches[0].clientX;
    const threshold = 40; // minimum pixel distance to trigger swipe

    if (diff > threshold) {
      doSlide(-1); // Swipe left
      touchStartRef.current = null;
    } else if (diff < -threshold) {
      doSlide(1); // Swipe right
      touchStartRef.current = null;
    }
  };

  const onTouchEnd = () => {
    touchStartRef.current = null;
  };

  // Auto-play
  useEffect(() => {
    if (total <= 1) return;
    const timer = setInterval(() => {
      if (!hoverRef.current && !lockRef.current) {
        doSlide(1);
      }
    }, interval);
    return () => clearInterval(timer);
  }, [interval, total, doSlide]);

  if (total === 0) return null;

  const slots = [];
  for (let off = -half - 3; off <= half + 3; off++) {
    slots.push({ idx: ci(center + off), off });
  }

  // Measure actual item size from DOM to avoid overshoot
  const getItemSize = () => {
    if (!trackRef.current) return count < 5 ? 182 : 216;
    const slides = trackRef.current.children;
    if (slides.length < 2) return count < 5 ? 182 : 216;
    const first = slides[0].getBoundingClientRect();
    const second = slides[1].getBoundingClientRect();
    return Math.abs(second.left - first.left);
  };

  const itemSize = getItemSize();

  return (
    <div
      className={s.carousel}
      onMouseEnter={() => { hoverRef.current = true; }}
      onMouseLeave={() => { hoverRef.current = false; }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      <div className={s.viewport}>
        <div
          ref={trackRef}
          className={s.track}
          style={{
            transform: `translateX(${shift * itemSize}px)`,
            transition: shift !== 0 ? 'transform 0.5s cubic-bezier(0.4,0,0.2,1)' : 'none',
          }}
          onTransitionEnd={onTrackTransitionEnd}
        >
          {slots.map(({ idx, off }) => {
            const dest = off - shift;
            const isCenter = dest === 0;

            return (
              <div
                key={off}
                className={s.slide}
                style={{
                  transform: isCenter ? 'scale(1.08)' : 'scale(0.88)',
                  opacity: isCenter ? 1 : 0.6,
                  transition: snapping ? 'none' : undefined,
                }}
              >
                {renderItem(items[idx], idx)}
              </div>
            );
          })}
        </div>
      </div>

      {total <= 15 && (
        <div className={s.dots}>
          {items.map((_, i) => (
            <button
              key={i}
              className={`${s.dot} ${i === center ? s.dotActive : ''}`}
              onClick={() => {
                if (lockRef.current || i === center) return;
                centerRef.current = i;
                setCenter(i);
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
