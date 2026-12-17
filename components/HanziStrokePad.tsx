'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import type { StrokeTraceChar } from '@/lib/beginnerZeroData';

interface HanziStrokePadProps {
  item: StrokeTraceChar;
  beginnerMode?: boolean;
  onCompleted?: (char: string) => void;
}

export function HanziStrokePad({
  item,
  beginnerMode = false,
  onCompleted,
}: HanziStrokePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [strokeCountDrawn, setStrokeCountDrawn] = useState(0);
  const [markedDone, setMarkedDone] = useState(false);

  const resetCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setStrokeCountDrawn(0);
  }, []);

  useEffect(() => {
    resetCanvas();
    setMarkedDone(false);
  }, [item.char, resetCanvas]);

  const getLocalCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const { x, y } = getLocalCoords(e);

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#0F294A';
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getLocalCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    setStrokeCountDrawn((prev) => prev + 1);
  };

  return (
    <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#D4AF37]/50 bg-[var(--bg-surface)] p-4 sm:grid-cols-12">
      {/* Left: Square 米字格 Canvas */}
      <div className="flex flex-col items-center gap-2.5 sm:col-span-5">
        <div className="relative h-52 w-52 overflow-hidden rounded-xl border-2 border-[#D4AF37] bg-[#FAF8F5] shadow-2xs select-none">
          {/* 米字格 grid guides */}
          <svg
            viewBox="0 0 200 200"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <line x1="100" y1="0" x2="100" y2="200" stroke="#D4AF37" strokeOpacity="0.4" strokeDasharray="4 4" />
            <line x1="0" y1="100" x2="200" y2="100" stroke="#D4AF37" strokeOpacity="0.4" strokeDasharray="4 4" />
            <line x1="0" y1="0" x2="200" y2="200" stroke="#D4AF37" strokeOpacity="0.25" strokeDasharray="4 4" />
            <line x1="200" y1="0" x2="0" y2="200" stroke="#D4AF37" strokeOpacity="0.25" strokeDasharray="4 4" />
          </svg>

          {/* Ghost target character */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center font-hanzi text-[142px] font-bold leading-none text-[#0F294A]/15"
          >
            {item.char}
          </div>

          <canvas
            ref={canvasRef}
            width={400}
            height={400}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative z-10 h-full w-full cursor-crosshair touch-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={resetCanvas}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:border-[#D4AF37] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Xóa viết lại</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMarkedDone(true);
              onCompleted?.(item.char);
            }}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              markedDone
                ? 'border-[#0F766E] bg-[#0F766E] text-white'
                : 'border-[#D4AF37] bg-[#0F294A] text-white hover:bg-[#0A1D36]'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>{markedDone ? 'Đã tập xong nét' : 'Xác nhận đã viết'}</span>
          </button>
        </div>
      </div>

      {/* Right: Character Breakdown & Stroke Rules */}
      <div className="flex flex-col justify-between gap-3 sm:col-span-7">
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline gap-2.5">
            {beginnerMode ? (
              <>
                <span className="text-2xl font-bold text-[#B45309] dark:text-[#D4AF37]">
                  {item.pinyin}
                </span>
                <span className="font-hanzi text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  ({item.char})
                </span>
              </>
            ) : (
              <>
                <span className="font-hanzi text-3xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  {item.char}
                </span>
                <span className="text-base font-bold text-[#B45309] dark:text-[#D4AF37]">
                  {item.pinyin}
                </span>
              </>
            )}
            <span className="font-mono-tabular text-xs font-semibold text-[var(--text-muted)]">
              {item.strokeCount} nét chuẩn
            </span>
          </div>

          <p className="text-xs font-medium text-[var(--text-ink)] sm:text-sm">
            Nghĩa: <strong>{item.meaning}</strong>
          </p>

          <div className="rounded-xl border border-[#D4AF37]/40 bg-[#FAF8F5] p-3 text-xs leading-relaxed dark:bg-[#171A21]">
            <p className="font-bold text-[#0F294A] dark:text-[#D4AF37]">
              Quy tắc thứ tự nét:
            </p>
            <p className="mt-1 text-[var(--text-ink)]">{item.strokeOrderRule}</p>
          </div>

          <ul className="space-y-1 text-xs text-[var(--text-muted)]">
            {item.strokeSteps.map((stepText) => (
              <li key={stepText} className="flex items-start gap-2">
                <span className="mt-1 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4AF37]" />
                <span>{stepText}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-[11px] text-[var(--text-muted)]">
          Đã tô thử <strong className="font-mono-tabular">{strokeCountDrawn}</strong> nét trên khung ô vuông · Dùng ngón tay hoặc chuột đồ theo chữ mờ bên trái.
        </p>
      </div>
    </div>
  );
}
