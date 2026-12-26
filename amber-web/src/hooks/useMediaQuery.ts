import { useState, useEffect } from 'react';

const MOBILE_BREAKPOINT = 700;

/**
 * Shared responsive hook — replaces all scattered window.innerWidth checks.
 * Returns { isMobile } that updates on window resize.
 */
export function useMediaQuery() {
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < MOBILE_BREAKPOINT);

  useEffect(() => {
    let ticking = false;
    const handleResize = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return { isMobile };
}
