import React from 'react';
import type { Metadata } from 'next';
import { StudyMaterialsHub } from '@/components/StudyMaterialsHub';

export const metadata: Metadata = {
  title: 'Tài Liệu VIP & Lộ Trình Từ Số 0 → Vững HSK 1 (3.0) – Hán Ngữ Studio',
  description:
    'Lộ trình tiếng Trung thực chiến từ con số 0 đến vững HSK 1 (3.0): Cẩm nang E-book 300 từ vựng, 36 bộ thủ, 25 cấu trúc ngữ pháp 4 lớp, phòng thi 75 câu và kho PDF/MP3.',
};

export default function DocumentsPage() {
  return <StudyMaterialsHub />;
}
