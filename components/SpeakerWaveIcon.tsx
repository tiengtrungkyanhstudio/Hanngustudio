'use client';

import React from 'react';
import { Volume2 } from 'lucide-react';

interface SpeakerWaveIconProps {
  active?: boolean;
  loading?: boolean;
  className?: string;
}

export function SpeakerWaveIcon({
  active = false,
  loading = false,
  className = 'h-4 w-4',
}: SpeakerWaveIconProps) {
  if (!active && !loading) {
    return <Volume2 className={className} aria-hidden="true" />;
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-end justify-center gap-[2px] ${className} ${
        loading ? 'animate-pulse' : ''
      }`}
    >
      <span className="tts-wave-bar h-[55%]" />
      <span className="tts-wave-bar tts-wave-bar-delay-1 h-full" />
      <span className="tts-wave-bar tts-wave-bar-delay-2 h-[72%]" />
    </span>
  );
}
