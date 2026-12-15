import React from 'react';
import type { Metadata } from 'next';
import { Hsk1InteractiveEbook } from '@/components/Hsk1InteractiveEbook';

export const metadata: Metadata = {
  title: 'Cẩm Nang Tương Tác HSK 1 (Chuẩn HSK 3.0) – Hán Ngữ Studio',
  description:
    'Sách điện tử tương tác 3 chương: Lộ trình & Quy tắc Biến điệu, Từ vựng HSK 1 (3.0) theo 8 chủ đề kèm giọng đọc Bắc Kinh 1.0x/0.75x và 25 Cấu trúc Ngữ pháp cốt lõi.',
};

export default function Hsk1InteractiveEbookPage() {
  return <Hsk1InteractiveEbook />;
}
