'use client';

import React from 'react';
import { Megaphone } from 'lucide-react';
import { useSiteSettings } from '@/components/SiteSettingsProvider';

export function AnnouncementBar() {
  const { settings } = useSiteSettings();
  const text = settings.announcement_text.trim();

  if (!settings.announcement_enabled || !text) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Thông báo nổi bật"
      className="border-b border-[var(--accent-gold)]/45 bg-[var(--accent-seal)] text-white"
    >
      <div className="site-announcement-inner mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-2 text-center text-xs font-medium sm:px-6 sm:text-sm lg:px-8">
        <Megaphone className="h-3.5 w-3.5 shrink-0 text-[#FDE68A]" />
        <span>{text}</span>
      </div>
    </div>
  );
}
