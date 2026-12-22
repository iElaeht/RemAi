'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

interface ScrollRevealProps {
  children: React.ReactElement;
  /** Retraso en ms antes de iniciar la animación de revelado. */
  delay?: number;
  /** Umbral de intersección (0 a 1) para considerar el elemento visible. */
  threshold?: number;
  /** Si se revela solo una vez (desconecta el observer tras la primera vez). */
  once?: boolean;
}

export function ScrollReveal({
  children,
  delay = 0,
  threshold = 0.15,
  once = true,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);

  // Respeto a prefers-reduced-motion: ya visible sin animación.
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const mediaQuery = typeof window !== 'undefined'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  const startReveal = useCallback(() => {
    setVisible(true);
    if (once && observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }
  }, [once]);

  useEffect(() => {
    const element = ref.current;
    if (!element || visible) return;

    observerRef.current = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry?.isIntersecting) {
          startReveal();
        }
      },
      { threshold, rootMargin: '0px 0px -10% 0px' },
    );

    observerRef.current.observe(element);

    return () => {
      observerRef.current?.disconnect();
      observerRef.current = null;
    };
  }, [threshold, once, startReveal, visible]);

  useEffect(() => {
    if (!mediaQuery) return;
    const handler = () => {
      if (mediaQuery.matches) {
        setVisible(true);
        observerRef.current?.disconnect();
        observerRef.current = null;
      }
    };
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, [mediaQuery]);

  const baseStyle: React.CSSProperties = {
    opacity: visible ? 1 : 0,
    transform: visible ? 'none' : 'translateY(20px)',
  };

  const transitionStyle: React.CSSProperties = {
    transition: `opacity 0.6s ease ${delay}ms, transform 0.6s ease ${delay}ms`,
  };

  return (
    <div ref={ref} style={{ ...baseStyle, ...transitionStyle }} className="inherit">
      {children}
    </div>
  );
}
