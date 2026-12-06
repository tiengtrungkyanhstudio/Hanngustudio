'use client';

import React from 'react';
import { getProfileCoverPreset, type ProfileCoverId } from '@/lib/profileCovers';

/**
 * Artistic Hán Ngữ SVG/CSS backdrop rendered inside Profile Header & Cover Picker.
 */
export function ProfileCoverBackdrop({
  coverId,
  className = '',
  showHanziWatermark = true,
}: {
  coverId: ProfileCoverId | string | null | undefined;
  className?: string;
  showHanziWatermark?: boolean;
}) {
  const preset = getProfileCoverPreset(coverId);

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${preset.gradientClass} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 600 220"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full opacity-30"
      >
        {preset.id === 'ink-mountain' && (
          <>
            <circle cx="485" cy="58" r="28" fill={preset.accentHex} fillOpacity="0.28" />
            <path
              d="M0 190 Q110 105 215 150 T420 115 T600 165 L600 220 L0 220 Z"
              fill="#000000"
              fillOpacity="0.35"
            />
            <path
              d="M0 205 Q150 130 300 175 T600 140 L600 220 L0 220 Z"
              fill="#FFFFFF"
              fillOpacity="0.12"
            />
          </>
        )}

        {preset.id === 'cinnabar-seal' && (
          <>
            <rect
              x="420"
              y="28"
              width="120"
              height="120"
              rx="14"
              fill="none"
              stroke={preset.accentHex}
              strokeWidth="4"
              strokeOpacity="0.45"
            />
            <rect
              x="434"
              y="42"
              width="92"
              height="92"
              rx="8"
              fill="none"
              stroke={preset.accentHex}
              strokeWidth="2"
              strokeDasharray="6 6"
              strokeOpacity="0.4"
            />
            <path
              d="M0 185 C160 145 340 210 600 155 L600 220 L0 220 Z"
              fill="#000000"
              fillOpacity="0.22"
            />
          </>
        )}

        {preset.id === 'jade-bamboo' && (
          <>
            <path
              d="M465 0 L470 220 M495 10 L492 220 M530 0 L538 220"
              stroke={preset.accentHex}
              strokeWidth="5"
              strokeOpacity="0.4"
            />
            <path
              d="M467 75 Q435 65 415 80 Q440 85 467 75 Z"
              fill={preset.accentHex}
              fillOpacity="0.45"
            />
            <path
              d="M494 115 Q528 100 550 118 Q522 122 494 115 Z"
              fill={preset.accentHex}
              fillOpacity="0.45"
            />
            <path
              d="M468 145 Q430 138 408 156 Q442 158 468 145 Z"
              fill={preset.accentHex}
              fillOpacity="0.35"
            />
          </>
        )}

        {preset.id === 'imperial-scroll' && (
          <>
            <rect
              x="24"
              y="20"
              width="552"
              height="180"
              rx="10"
              fill="none"
              stroke={preset.accentHex}
              strokeWidth="2"
              strokeOpacity="0.35"
            />
            <line
              x1="80"
              y1="20"
              x2="80"
              y2="200"
              stroke={preset.accentHex}
              strokeWidth="1"
              strokeOpacity="0.25"
            />
            <line
              x1="140"
              y1="20"
              x2="140"
              y2="200"
              stroke={preset.accentHex}
              strokeWidth="1"
              strokeOpacity="0.25"
            />
            <circle
              cx="505"
              cy="110"
              r="56"
              fill="none"
              stroke={preset.accentHex}
              strokeWidth="2"
              strokeOpacity="0.35"
            />
          </>
        )}

        {preset.id === 'amber-lantern' && (
          <>
            <ellipse cx="475" cy="82" rx="34" ry="44" fill={preset.accentHex} fillOpacity="0.28" />
            <line
              x1="475"
              y1="0"
              x2="475"
              y2="38"
              stroke={preset.accentHex}
              strokeWidth="2.5"
              strokeOpacity="0.55"
            />
            <ellipse cx="545" cy="115" rx="22" ry="28" fill={preset.accentHex} fillOpacity="0.22" />
            <line
              x1="545"
              y1="0"
              x2="545"
              y2="87"
              stroke={preset.accentHex}
              strokeWidth="2"
              strokeOpacity="0.45"
            />
          </>
        )}

        {preset.id === 'midnight-pavilion' && (
          <>
            <circle cx="495" cy="64" r="34" fill={preset.accentHex} fillOpacity="0.35" />
            <path
              d="M360 150 L460 112 L560 150 Z"
              fill="none"
              stroke={preset.accentHex}
              strokeWidth="3"
              strokeOpacity="0.45"
            />
            <path
              d="M385 150 L385 210 M460 150 L460 210 M535 150 L535 210"
              stroke={preset.accentHex}
              strokeWidth="2.5"
              strokeOpacity="0.35"
            />
            <path
              d="M0 190 Q180 165 360 190 T600 180 L600 220 L0 220 Z"
              fill="#000000"
              fillOpacity="0.3"
            />
          </>
        )}
      </svg>

      {showHanziWatermark && (
        <div className="pointer-events-none absolute right-4 bottom-2 select-none text-right">
          <span
            className="font-display text-2xl font-bold tracking-[0.22em] opacity-30 sm:text-3xl"
            style={{ color: preset.accentHex }}
          >
            {preset.hanziTitle}
          </span>
        </div>
      )}
    </div>
  );
}
