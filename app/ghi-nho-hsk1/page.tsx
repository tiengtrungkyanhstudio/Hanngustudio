import type { Metadata } from 'next';
import { Hsk1DeepMemoryStudio } from '@/components/Hsk1DeepMemoryStudio';

export const metadata: Metadata = {
  title: 'Ghi Nhớ Sâu & Bài Tập HSK 1 (3.0)',
  description:
    'Hệ thống ghi nhớ sâu 300 từ vựng HSK 1 (3.0) theo chặng gọn 10 từ/phiên với Móc nhớ bộ thủ, Lịch ôn ngắt quãng SRS, Sổ từ hay quên và 4 dạng bài tập phản xạ.',
};

export default function GhiNhoHsk1Page() {
  return <Hsk1DeepMemoryStudio />;
}
