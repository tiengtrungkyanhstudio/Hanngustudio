import React from 'react';
import type { Metadata, Viewport } from 'next';
import { Fraunces, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';
import { SiteSettingsProvider } from '@/components/SiteSettingsProvider';
import { VipThemeProvider } from '@/components/VipThemeProvider';
import { OnlinePresenceProvider } from '@/components/OnlinePresenceContext';
import { TopNav } from '@/components/TopNav';
import { AnnouncementBar } from '@/components/AnnouncementBar';
import { Footer } from '@/components/Footer';
import { RealtimeChatWidget } from '@/components/RealtimeChatWidget';
import { VisitorTracker } from '@/components/VisitorTracker';
import { getSiteUrl } from '@/lib/types';
import { darkenHexColor, fetchServerSiteSettings } from '@/lib/siteSettings';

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

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export async function generateMetadata(): Promise<Metadata> {
  const settings = await fetchServerSiteSettings();
  const brandName = settings.site_name || 'Hán Ngữ Studio';
  const fullTitle = `${brandName} – Lộ Trình Tiếng Trung Thực Chiến Từ Số 0 → Vững HSK 1 (3.0)`;

  return {
    metadataBase: getMetadataBase(siteUrl),
    title: {
      default: fullTitle,
      template: `%s | ${brandName}`,
    },
    description:
      'Lộ trình tiếng Trung thực chiến từ con số 0 đến vững HSK 1 (3.0): học phát âm Pinyin chuẩn Bắc Kinh, 29 bài tập sửa liền, 40 câu giao tiếp, tra cứu 214 bộ thủ và kho tài liệu VIP.',
    openGraph: {
      type: 'website',
      locale: 'vi_VN',
      url: siteUrl,
      siteName: brandName,
      title: fullTitle,
      description:
        'Lộ trình tiếng Trung thực chiến từ con số 0 đến vững HSK 1 (3.0) dành cho người mới bắt đầu với giao diện tinh gọn, chuẩn mực.',
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description:
        'Lộ trình tiếng Trung thực chiến từ con số 0 đến vững HSK 1 (3.0) dành cho người chưa biết gì & người mới học.',
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialSettings = await fetchServerSiteSettings();
  const brandName = initialSettings.site_name || 'Hán Ngữ Studio';
  const accentHover = darkenHexColor(initialSettings.primary_color, 0.16);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: brandName,
    url: siteUrl,
    description:
      'Lộ trình tiếng Trung thực chiến từ con số 0 đến vững HSK 1 (3.0) với bảng Pinyin tương tác, 214 bộ thủ và phòng luyện tập.',
  };

  return (
    <html
      lang="vi"
      className={`${fraunces.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}${
        initialSettings.theme_mode === 'dark' ? ' dark' : ''
      }`}
      style={
        {
          '--accent-seal': initialSettings.primary_color,
          '--accent-seal-hover': accentHover,
        } as React.CSSProperties
      }
      suppressHydrationWarning
    >
      <body className="flex min-h-[100dvh] max-w-full flex-col overflow-x-clip bg-[var(--bg-canvas)] text-[var(--text-ink)] antialiased transition-colors duration-150">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <AuthProvider>
          <SiteSettingsProvider initialSettings={initialSettings}>
            <VipThemeProvider>
              <OnlinePresenceProvider>
                <VisitorTracker />
                <TopNav />
                <AnnouncementBar />
                <main className="flex-1 max-w-full overflow-x-hidden pb-20 lg:pb-0">{children}</main>
                <Footer />
                <RealtimeChatWidget />
              </OnlinePresenceProvider>
            </VipThemeProvider>
          </SiteSettingsProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
