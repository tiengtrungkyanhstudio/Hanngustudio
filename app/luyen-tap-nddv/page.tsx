import type { Metadata } from 'next';
import { NddvPracticeStudio } from '@/components/NddvPracticeStudio';

export const metadata: Metadata = {
  title: 'Luyện Tập HSK 1–3 (3.0) Chuẩn NDĐV (Nghe – Đọc – Dịch – Viết) | Hán Ngữ Studio',
  description:
    'Hệ thống luyện tập thích ứng 60/25/15 theo tiêu chuẩn NDĐV: Nói Audio Blob, gõ Pinyin chuẩn thanh điệu, gõ chữ Hán, dịch 2 đầu Trung ↔ Việt và cặp từ đảo chữ dễ nhầm.',
};

export default function NddvPracticePage() {
  return <NddvPracticeStudio />;
}
