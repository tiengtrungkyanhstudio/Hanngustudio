import type { Metadata } from 'next';
import { FlashcardStudio } from '@/components/FlashcardStudio';

export const metadata: Metadata = {
  title: 'Flashcard Từ Vựng HSK Tương Tác',
  description:
    'Học từ vựng tiếng Trung qua thẻ lật 3D kèm Pinyin, Âm Hán Việt, câu ví dụ và trình phát âm chuẩn Bắc Kinh 4 tốc độ.',
};

export default function FlashcardPage() {
  return <FlashcardStudio />;
}
