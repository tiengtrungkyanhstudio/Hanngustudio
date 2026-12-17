import type { Metadata } from 'next';
import { PersonalVocabStudio } from '@/components/PersonalVocabStudio';

export const metadata: Metadata = {
  title: 'Tài Liệu Ôn Từ Vựng Cá Nhân (HSK 1 + Biến Tấu HSK 1+) · Hán Ngữ Studio',
  description:
    'Sổ ôn từ vựng cá nhân hóa: giữ nền HSK 1 (3.0), biến tấu sang bối cảnh công việc thực tế bằng mẫu sẵn hoặc Gemini AI, ôn SRS và in PDF A4.',
};

export default function PersonalVocabPage() {
  return <PersonalVocabStudio />;
}
