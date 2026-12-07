import type { Metadata } from 'next';
import { HskPracticeExamHub } from '@/components/HskPracticeExamHub';

export const metadata: Metadata = {
  title: 'Luyện tập & Thi thử HSK',
  description:
    'Luyện tập câu hỏi Nghe hiểu, Từ vựng, Ngữ pháp và Thi thử HSK tính giờ chuẩn Bắc Kinh với tính năng xáo trộn đề thi thông minh.',
};

export default function LuyenTapPage() {
  return <HskPracticeExamHub />;
}
