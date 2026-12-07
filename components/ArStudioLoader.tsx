'use client';

import dynamic from 'next/dynamic';

const DynamicArCalligraphyStudio = dynamic(
  () => import('@/components/ArCalligraphyStudio').then((mod) => mod.ArCalligraphyStudio),
  {
    ssr: false,
    loading: () => (
      <div className="mx-auto flex min-h-[60dvh] max-w-7xl items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-[#D4AF37]/50 bg-[var(--bg-surface)] p-6 text-center">
          <p className="font-display text-lg font-bold text-[var(--text-ink)]">
            Đang mở không gian AR Luyện Viết...
          </p>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            Đang tải dữ liệu nét chữ và từ điển Hán tự
          </p>
        </div>
      </div>
    ),
  }
);

export function ArStudioLoader({ initialChar }: { initialChar?: string }) {
  return <DynamicArCalligraphyStudio initialChar={initialChar} />;
}
