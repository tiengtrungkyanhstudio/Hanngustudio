import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'Thi thử HSK 3.0 (Cấp 1 – Cấp 9)',
  description:
    'Hệ thống thi thử HSK 3.0 trực tuyến theo 9 cấp độ với cấu trúc 3 phần: Nghe hiểu (40%), Đọc hiểu (35%), Gõ chữ (25%), chấm điểm thang 100 và xem lại đáp án sai.',
};

export default function MockExamLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
