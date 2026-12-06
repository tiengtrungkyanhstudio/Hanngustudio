'use client';

import React from 'react';
import { useSiteSettings } from '@/components/SiteSettingsProvider';

export function Footer() {
  const { settings } = useSiteSettings();

  return (
    <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-6 transition-colors duration-150">
      <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
        <p className="text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
          {settings.footer_text}
        </p>
      </div>
    </footer>
  );
}
