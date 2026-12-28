"use client";

import { useState, useCallback } from "react";
import Image from "next/image";

interface ResilientChapterImageProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  fill?: boolean;
  className?: string;
  loading?: "eager" | "lazy";
  priority?: boolean;
  draggable?: boolean;
  decoding?: "async" | "auto" | "sync";
  /**
   * URL de fallback (data-saver) que se intenta si la imagen principal falla.
   */
  fallbackSrc?: string;
  onLoad?: (e: React.SyntheticEvent<HTMLImageElement>) => void;
}

export default function ResilientChapterImage({
  src,
  alt,
  width,
  height,
  fill,
  className,
  loading: loadingProp = "lazy",
  priority,
  draggable = false,
  decoding = "async",
  fallbackSrc,
  onLoad,
}: ResilientChapterImageProps) {
  // Next.js <Image /> no permite "priority" y "loading='lazy'" al mismo tiempo.
  // Si priority=true, loading debe ir undefined.
  const loading = priority ? undefined : loadingProp;
  const [error, setError] = useState(false);
  const [fallbackTried, setFallbackTried] = useState(false);

  const handleError = useCallback(() => {
    if (!error && fallbackSrc && !fallbackTried) {
      setFallbackTried(true);
      return;
    }
    setError(true);
  }, [error, fallbackSrc, fallbackTried]);

  if (error) {
    return (
      <div
        className={`flex items-center justify-center min-h-[200px] bg-[#0d111a] border border-white/10 rounded-lg ${className ?? ""}`}
      >
        <span className="text-xs text-neutral-500">No se pudo cargar la página</span>
      </div>
    );
  }

  const finalSrc = fallbackTried && fallbackSrc ? fallbackSrc : src;

  return (
    <Image
      src={finalSrc}
      alt={alt}
      width={width}
      height={height}
      fill={fill}
      loading={loading}
      decoding={decoding}
      draggable={draggable}
      className={className}
      onError={handleError}
      onLoad={(e) => onLoad?.(e as unknown as React.SyntheticEvent<HTMLImageElement>)}
      priority={priority}
      unoptimized
    />
  );
}