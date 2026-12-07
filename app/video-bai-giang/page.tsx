import type { Metadata } from 'next';
import { VideoLessonsHub } from '@/components/VideoLessonsHub';

export const metadata: Metadata = {
  title: 'Video bài giảng tiếng Trung',
  description:
    'Kho video bài giảng YouTube phân cấp theo lộ trình Nhập môn và HSK 1–4 giúp học viên luyện phát âm và giao tiếp chuẩn Bắc Kinh.',
};

export default function VideoBaiGiangPage() {
  return <VideoLessonsHub />;
}
