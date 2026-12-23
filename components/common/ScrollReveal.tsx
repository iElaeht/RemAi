'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

interface ScrollRevealProps {
  children: React.ReactElement;
  delay?: number;
  threshold?: number;
  once?: boolean;
  className?: string;
}

export function ScrollReveal({
  children,
  delay = 0,
  threshold = 0.15,
  once = true,
  className = '',
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);

  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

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
      { threshold, rootMargin: '0px 0px -8% 0px' },
    );

    observerRef.current.observe(element);

    return () => {
      observerRef.current?.disconnect();
      observerRef.current = null;
    };
  }, [threshold, startReveal, visible]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = () => {
      if (mediaQuery.matches) {
        setVisible(true);
        observerRef.current?.disconnect();
        observerRef.current = null;
      }
    };
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  return (
    <div
      ref={ref}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'none' : 'translateY(16px)',
        transition: `opacity 0.55s ease ${delay}ms, transform 0.55s ease ${delay}ms`,
      }}
      className={className}
    >
      {children}
    </div>
  );
}