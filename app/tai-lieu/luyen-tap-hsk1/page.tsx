import React from 'react';
import type { Metadata } from 'next';
import { Hsk1PremiumPracticeRoom } from '@/components/Hsk1PremiumPracticeRoom';

export const metadata: Metadata = {
  title: 'Phòng Luyện Tập Thực Chiến HSK 1 (Chuẩn HSK 3.0) – Hán Ngữ Studio',
  description:
    'Phòng luyện tập HSK 1 chuẩn 3.0 gồm 4 chuyên đề tương tác: Từ vựng & Thanh điệu, Nghe hiểu Bắc Kinh, Ghép câu ngữ pháp và Đề thi thử tính giờ.',
};

export default function Hsk1PremiumPracticePage() {
  return <Hsk1PremiumPracticeRoom />;
}
