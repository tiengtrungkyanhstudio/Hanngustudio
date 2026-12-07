'use client';

import dynamic from 'next/dynamic';

const DynamicAiSpeakingStudio = dynamic(
  () => import('@/components/AiSpeakingStudio').then((mod) => mod.AiSpeakingStudio),
  {
    ssr: false,
    loading: () => (
      <div className="mx-auto flex min-h-[60dvh] max-w-7xl items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-[#D4AF37]/50 bg-[var(--bg-surface)] p-6 text-center">
          <p className="font-display text-lg font-bold text-[var(--text-ink)]">
            Đang mở Phòng Luyện Nói AI...
          </p>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            Đang khởi tạo bộ nhận diện giọng nói và chấm phát âm
          </p>
        </div>
      </div>
    ),
  }
);

export function AiSpeakingLoader({ initialText }: { initialText?: string }) {
  return <DynamicAiSpeakingStudio initialText={initialText} />;
}
