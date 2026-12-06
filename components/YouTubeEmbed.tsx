import React from 'react';
import { extractYouTubeVideoId } from '@/lib/types';

interface YouTubeEmbedProps {
  url: string | null | undefined;
  title: string;
  className?: string;
}

export function YouTubeEmbed({ url, title, className = '' }: YouTubeEmbedProps) {
  const videoId = extractYouTubeVideoId(url);
  if (!videoId) return null;

  const embedSrc = `https://www.youtube.com/embed/${videoId}?rel=0`;

  return (
    <div
      className={`overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-black ${className}`}
    >
      <div className="aspect-video w-full">
        <iframe
          src={embedSrc}
          title={`Video bài giảng: ${title}`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          className="h-full w-full border-0"
        />
      </div>
    </div>
  );
}
