import type { Metadata } from 'next';
import { GuideVideosHub } from '@/components/GuideVideosHub';

export const metadata: Metadata = {
  title: 'Video & Tài Liệu Hướng Dẫn Sử Dụng Web | Hán Ngữ Studio',
  description:
    'Tổng hợp video ngắn và tài liệu 3 bước hướng dẫn sử dụng Hán Ngữ Studio: học từ số 0, luyện chuẩn NDĐV HSK 1-3, chấm phát âm AI và sổ từ vựng cá nhân.',
};

export default function GuidePage() {
  return <GuideVideosHub />;
}
