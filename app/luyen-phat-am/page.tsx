import React from 'react';
import type { Metadata } from 'next';
import { AiSpeakingStudio } from '@/components/AiSpeakingStudio';

export const metadata: Metadata = {
  title: 'AI Luyện Nói, Sửa Ngữ Pháp & Chấm Phát Âm Từng Chữ',
  description:
    'Tự nhập hoặc nói tiếng Trung để AI sửa lỗi ngữ pháp chuẩn HSK và chấm điểm phát âm chi tiết từng chữ Hán theo giọng chuẩn Bắc Kinh.',
};

interface LuyenPhatAmPageProps {
  searchParams?: Promise<{ text?: string }>;
}

export default async function LuyenPhatAmPage({ searchParams }: LuyenPhatAmPageProps) {
  const params = searchParams ? await searchParams : undefined;
  const initialText = typeof params?.text === 'string' ? params.text : undefined;

  return <AiSpeakingStudio initialText={initialText} />;
}
