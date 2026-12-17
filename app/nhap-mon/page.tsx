import React from 'react';
import type { Metadata } from 'next';
import { BeginnerZeroStudio } from '@/components/BeginnerZeroStudio';

export const metadata: Metadata = {
  title: 'Nhập Môn Tiếng Trung Từ Con Số 0 – Hán Ngữ Studio',
  description:
    'Xóa mù bảng phát âm Pinyin (21 thanh mẫu, 36 vận mẫu, 4 thanh điệu) với sơ đồ đặt lưỡi trực quan, trò chơi bắt nhịp thanh điệu và Lộ trình 7 ngày cho người mới bắt đầu.',
};

export default function BeginnerZeroPage() {
  return <BeginnerZeroStudio />;
}
