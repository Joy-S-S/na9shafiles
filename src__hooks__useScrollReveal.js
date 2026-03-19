import { useEffect, useRef, useCallback } from 'react';

/**
 * Hook that adds 'visible' class to .reveal elements when they scroll into view.
 * Re-scans the DOM whenever called, so it works with dynamically loaded content.
 */
export function useScrollReveal() {
  const observerRef = useRef(null);

  useEffect(() => {
    if (!observerRef.current) {
      observerRef.current = new IntersectionObserver(
        (entries) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add('visible');
              observerRef.current?.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: '0px 0px -20px 0px' }
      );
    }

    // Observe all .reveal elements that aren't already visible
    const scan = () => {
      const revealElements = document.querySelectorAll('.reveal:not(.visible)');
      revealElements.forEach(el => observerRef.current?.observe(el));
    };

    // Scan immediately and again after a short delay (for async content)
    scan();
    const timer1 = setTimeout(scan, 300);
    const timer2 = setTimeout(scan, 1000);
    const timer3 = setTimeout(scan, 2000);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
    };
  });

  useEffect(() => {
    return () => {
      observerRef.current?.disconnect();
    };
  }, []);
}
