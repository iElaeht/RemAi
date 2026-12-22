"use client";

import React from "react";
import { X } from "lucide-react";
import { BsFillImageFill } from "react-icons/bs";

export type CropAspectKind = "avatar" | "banner";

export interface MediaCropTransform {
  kind: CropAspectKind;
  isGif: boolean;
  zoom: number;
  rotation: number;
  offset: { x: number; y: number };
}

interface MediaCropModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (dataUrl: string) => void;
  onConfirmMeta?: (payload: {
    outputUrl: string;
    transform: MediaCropTransform;
  }) => void;
  imageUrl: string;
  mimeType?: string;
  kind?: CropAspectKind;
  title?: string;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const AVATAR_STAGE_CLASSES =
  "w-full max-w-[330px] sm:max-w-[390px] md:max-w-[430px]";
const BANNER_STAGE_CLASSES = "w-full";

const BANNER_GUIDE_Y = 28;
const BANNER_GUIDE_HEIGHT = 44;

function detectGif(url: string, mimeType?: string): boolean {
  if (mimeType === "image/gif") return true;
  return /\.gif(\?|#|$)/i.test(url);
}

function FilledRotateFrameIcon() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <rect x="6" y="10" width="10" height="10" rx="2" />
      <path d="M12.5 3.2 8.8 6.4l3.7 3.2V7.8c3.3 0 5.7 2.1 5.7 5.2 0 .7-.1 1.4-.4 2l1.8.8c.4-.9.6-1.8.6-2.8 0-4.3-3.3-7.4-7.7-7.4V3.2Z" />
    </svg>
  );
}

export default function MediaCropModal({
  isOpen,
  onClose,
  onConfirm,
  onConfirmMeta,
  imageUrl,
  mimeType,
  kind = "avatar",
  title = "Editar Imagen",
}: MediaCropModalProps) {
  const [zoom, setZoom] = React.useState(MIN_ZOOM);
  const [rotation, setRotation] = React.useState(0);
  const [offset, setOffset] = React.useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = React.useState(false);
  const [imageBroken, setImageBroken] = React.useState(false);

  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const dragStartRef = React.useRef<{
    pointerX: number;
    pointerY: number;
    originX: number;
    originY: number;
  } | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isAvatar = kind === "avatar";
  const isGif = detectGif(imageUrl, mimeType);
  const normalizedRotation = ((rotation % 360) + 360) % 360;
  const zoomPercent = ((zoom - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM)) * 100;
  const stageWidthClass = isAvatar ? AVATAR_STAGE_CLASSES : BANNER_STAGE_CLASSES;
  const hasChanges =
    Math.abs(zoom - MIN_ZOOM) > 0.01 ||
    normalizedRotation !== 0 ||
    Math.abs(offset.x) > 1 ||
    Math.abs(offset.y) > 1;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    setOffset({
      x:
        dragStartRef.current.originX +
        (e.clientX - dragStartRef.current.pointerX),
      y:
        dragStartRef.current.originY +
        (e.clientY - dragStartRef.current.pointerY),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleReset = () => {
    setZoom(MIN_ZOOM);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  };

  const emitResult = (outputUrl: string) => {
    onConfirm(outputUrl);
    onConfirmMeta?.({
      outputUrl,
      transform: {
        kind,
        isGif,
        zoom,
        rotation: normalizedRotation,
        offset,
      },
    });
  };

  const handleApply = () => {
    if (!imageUrl || imageBroken) return;

    // Para GIFs preservamos el archivo animado (canvas congelaría el frame 0)
    if (isGif) {
      emitResult(imageUrl);
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const outWidth = isAvatar ? 512 : 1200;
      const outHeight = isAvatar ? 512 : 375;

      const stageRect = stageRef.current?.getBoundingClientRect();
      const stageWidth = stageRect?.width || (isAvatar ? 420 : 480);
      const stageHeight = stageRect?.height || (isAvatar ? 420 : 320);

      const guideHeightPx = isAvatar
        ? stageHeight
        : (stageHeight * BANNER_GUIDE_HEIGHT) / 100;

      const scaleX = outWidth / stageWidth;
      const scaleY = outHeight / guideHeightPx;

      const canvas = document.createElement("canvas");
      canvas.width = outWidth;
      canvas.height = outHeight;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        emitResult(imageUrl);
        return;
      }

      ctx.fillStyle = "#0d1420";
      ctx.fillRect(0, 0, outWidth, outHeight);

      const rad = (normalizedRotation * Math.PI) / 180;
      const baseScale = Math.max(
        stageWidth / img.naturalWidth,
        stageHeight / img.naturalHeight,
      );

      ctx.save();
      ctx.translate(
        outWidth / 2 + offset.x * scaleX,
        outHeight / 2 + offset.y * scaleY,
      );
      ctx.rotate(rad);
      ctx.scale(zoom * scaleX, zoom * scaleY);

      const drawW = img.naturalWidth * baseScale;
      const drawH = img.naturalHeight * baseScale;
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      try {
        emitResult(canvas.toDataURL("image/png"));
      } catch {
        emitResult(imageUrl);
      }
    };
    img.onerror = () => emitResult(imageUrl);
    img.src = imageUrl;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden overscroll-none bg-black/80 p-3 backdrop-blur-xs sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[92dvh] w-full max-w-[440px] overflow-y-auto rounded-2xl border border-slate-700/60 bg-[#111927] p-4 text-slate-100 shadow-2xl sm:max-w-[500px] sm:p-6 md:max-w-[540px]"
      >
        <div className="mb-4 flex items-center justify-between gap-2 px-0.5 sm:mb-5">
          <div className="flex min-w-0 items-center gap-2">
            <h3 className="truncate text-base font-semibold tracking-tight sm:text-lg">
              {title}
            </h3>
            {isGif && (
              <span className="shrink-0 rounded-md border border-violet-400/30 bg-violet-500/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-violet-200">
                GIF
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        <div
          ref={stageRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`relative mx-auto touch-none select-none overflow-hidden rounded-xl border border-slate-800 bg-[#0d1420] ${stageWidthClass} ${
            isAvatar ? "aspect-square" : "h-64 sm:h-72 md:h-80"
          } ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
        >
          {imageUrl && !imageBroken ? (
            <img
              src={imageUrl}
              alt="Vista previa editable"
              draggable={false}
              onError={() => setImageBroken(true)}
              style={{
                transform: `translate3d(${offset.x}px, ${offset.y}px, 0) rotate(${rotation}deg) scale(${zoom})`,
              }}
              className="block h-full w-full object-cover transition-transform duration-150 ease-out"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-slate-400">
              No se pudo cargar la imagen
            </div>
          )}

          {isAvatar ? (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <defs>
                <mask id="profile-avatar-mask">
                  <rect width="100" height="100" fill="white" />
                  <circle cx="50" cy="50" r="44" fill="black" />
                </mask>
              </defs>
              <rect
                width="100"
                height="100"
                fill="rgba(7, 9, 15, 0.62)"
                mask="url(#profile-avatar-mask)"
              />
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="none"
                stroke="rgba(255, 255, 255, 0.85)"
                strokeWidth="0.9"
              />
            </svg>
          ) : (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <defs>
                <mask id="profile-banner-mask">
                  <rect width="100" height="100" fill="white" />
                  <rect
                    x="0"
                    y={BANNER_GUIDE_Y}
                    width="100"
                    height={BANNER_GUIDE_HEIGHT}
                    fill="black"
                  />
                </mask>
              </defs>
              <rect
                width="100"
                height="100"
                fill="rgba(7, 9, 15, 0.68)"
                mask="url(#profile-banner-mask)"
              />
              <line
                x1="0"
                y1={BANNER_GUIDE_Y}
                x2="100"
                y2={BANNER_GUIDE_Y}
                stroke="rgba(255, 255, 255, 0.9)"
                strokeWidth="0.8"
                vectorEffect="non-scaling-stroke"
              />
              <line
                x1="0"
                y1={BANNER_GUIDE_Y + BANNER_GUIDE_HEIGHT}
                x2="100"
                y2={BANNER_GUIDE_Y + BANNER_GUIDE_HEIGHT}
                stroke="rgba(255, 255, 255, 0.9)"
                strokeWidth="0.8"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          )}
        </div>

        <div
          className={`relative mx-auto mt-8 flex items-center justify-center sm:mt-9 ${stageWidthClass}`}
        >
          <div className="flex w-full max-w-[235px] items-center gap-2.5 sm:max-w-[275px]">
            <BsFillImageFill size={17} className="shrink-0 text-slate-400" />
            <input
              type="range"
              aria-label="Zoom"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              style={{
                background: `linear-gradient(to right, #fbbf24 ${zoomPercent}%, rgba(51, 65, 85, 0.75) ${zoomPercent}%)`,
              }}
              className="h-1 flex-1 cursor-pointer appearance-none rounded-full [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#111927] [&::-webkit-slider-thumb]:bg-slate-100 [&::-webkit-slider-thumb]:shadow [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#111927] [&::-moz-range-thumb]:bg-slate-100"
            />
            <BsFillImageFill size={26} className="shrink-0 text-slate-100" />
          </div>

          <button
            type="button"
            onClick={() => setRotation((r) => r + 90)}
            title={`Girar 90° (${normalizedRotation}°)`}
            aria-label="Girar imagen"
            className="absolute right-0 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg bg-transparent text-slate-300 transition-colors hover:text-amber-200"
          >
            <FilledRotateFrameIcon />
          </button>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-2 px-0.5 sm:mt-9">
          <button
            type="button"
            disabled={!hasChanges}
            onClick={handleReset}
            className="cursor-pointer text-xs font-medium text-slate-200 transition-colors hover:underline disabled:cursor-not-allowed disabled:text-slate-500 disabled:no-underline sm:text-sm"
          >
            Reiniciar
          </button>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-slate-700/60 bg-[#162030] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 sm:px-4 sm:text-sm"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={imageBroken}
              onClick={handleApply}
              className="cursor-pointer rounded-xl bg-indigo-500 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-indigo-400 disabled:opacity-50 sm:px-5 sm:text-sm"
            >
              Aplicar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}