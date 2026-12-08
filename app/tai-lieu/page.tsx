import React from 'react';
import type { Metadata } from 'next';
import { StudyMaterialsHub } from '@/components/StudyMaterialsHub';

export const metadata: Metadata = {
  title: 'Kho Tài Liệu Học Viên – Giáo Trình PDF, MP3 & Đề Thi HSK',
  description:
    'Kho giáo trình PDF, file nghe MP3 và đề thi HSK 1 đến HSK 6 dành cho học viên Hán Ngữ Studio.',
};

export default function DocumentsPage() {
  return <StudyMaterialsHub />;
}
