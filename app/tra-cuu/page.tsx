import React from 'react';
import type { Metadata } from 'next';
import { QuickLookupStudio } from '@/components/QuickLookupStudio';

export const metadata: Metadata = {
  title: 'Tra cứu từ nhanh & 214 Bộ thủ – Hán Ngữ Studio',
  description:
    'Tra cứu tức thì Chữ Hán, Pinyin có dấu hoặc không dấu, Hán-Việt, nghĩa tiếng Việt, tách bộ thủ từng chữ và bảng 214 bộ thủ Khang Hy kèm phát âm Bắc Kinh.',
};

export default function TraCuuPage() {
  return <QuickLookupStudio />;
}
