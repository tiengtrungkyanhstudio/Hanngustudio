import React from 'react';
import type { Metadata } from 'next';
import { ArCalligraphyStudio } from '@/components/ArCalligraphyStudio';

export const metadata: Metadata = {
  title: 'AR Luyện Viết Chữ Hán',
  description:
    'Luyện viết chữ Hán qua Camera AR trực tiếp hoặc Chế độ Bảng Giấy Mô Phỏng cùng hướng dẫn thứ tự nét chuẩn.',
};

interface ArLuyenVietPageProps {
  searchParams?: Promise<{ char?: string }>;
}

export default async function ArLuyenVietPage({ searchParams }: ArLuyenVietPageProps) {
  const params = searchParams ? await searchParams : undefined;
  const initialChar = typeof params?.char === 'string' ? params.char : undefined;

  return <ArCalligraphyStudio initialChar={initialChar} />;
}
