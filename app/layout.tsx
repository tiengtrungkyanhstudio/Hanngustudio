import React from 'react';
import type { Metadata } from 'next';
import { Fraunces, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';
import { TopNav } from '@/components/TopNav';
import { Footer } from '@/components/Footer';
import { getSiteUrl } from '@/lib/types';

const fraunces = Fraunces({
  subsets: ['latin', 'vietnamese'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
});

const siteUrl = getSiteUrl();

function getMetadataBase(url: string): URL {
  try {
    return new URL(url);
  } catch {
    return new URL('http://localhost:3000');
  }
}

export const metadata: Metadata = {
  metadataBase: getMetadataBase(siteUrl),
  title: {
    default: 'Hán Ngữ Studio – Học Tiếng Trung Chuẩn HSK & Tài Liệu',
    template: '%s | Hán Ngữ Studio',
  },
  description:
    'Học tiếng Trung bài bản theo chuẩn HSK 3.0 từ Cấp 1 đến Cấp 9 với bài giảng chuyên sâu, bảng từ vựng chữ Hán kèm Pinyin và kho tài liệu PDF/MP3 dành cho học viên.',
  openGraph: {
    type: 'website',
    locale: 'vi_VN',
    url: siteUrl,
    siteName: 'Hán Ngữ Studio',
    title: 'Hán Ngữ Studio – Học Tiếng Trung Chuẩn HSK & Tài Liệu',
    description:
      'Học tiếng Trung bài bản theo chuẩn HSK 3.0 từ Cấp 1 đến Cấp 9 với bài giảng chuyên sâu, bảng từ vựng chữ Hán kèm Pinyin và kho tài liệu PDF/MP3.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Hán Ngữ Studio – Học Tiếng Trung Chuẩn HSK & Tài Liệu',
    description:
      'Học tiếng Trung bài bản theo chuẩn HSK 3.0 từ Cấp 1 đến Cấp 9 với bài giảng chuyên sâu, bảng từ vựng chữ Hán kèm Pinyin và kho tài liệu PDF/MP3.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: 'Hán Ngữ Studio',
    url: siteUrl,
    description:
      'Nền tảng học tiếng Trung HSK với bài giảng chuẩn mực, từ vựng Hán tự kèm Pinyin và kho tài liệu PDF/MP3.',
  };

  return (
    <html
      lang="vi"
      className={`${fraunces.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#1C1917] antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <AuthProvider>
          <TopNav />
          <main className="flex-1">{children}</main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
