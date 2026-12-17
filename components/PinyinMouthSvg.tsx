'use client';

import React from 'react';
import type { MouthDiagramType } from '@/lib/beginnerZeroData';

interface PinyinMouthSvgProps {
  type: MouthDiagramType;
  symbol: string;
}

const DIAGRAM_CAPTIONS: Record<MouthDiagramType, string> = {
  'bilabial-plain': 'Hai môi khép nhẹ, giữ hơi bên trong',
  'bilabial-aspirated': 'Hai môi bật mạnh luồng hơi ra ngoài',
  labiodental: 'Răng trên chạm môi dưới, thổi hơi nhẹ',
  'alveolar-plain': 'Đầu lưỡi chạm chân răng trên, không bật hơi',
  'alveolar-aspirated': 'Đầu lưỡi chạm chân răng trên + bật hơi mạnh',
  'velar-plain': 'Cuống lưỡi chạm vòm họng mềm, buông nhẹ',
  'velar-aspirated': 'Cuống lưỡi bật luồng hơi mạnh từ cổ họng',
  'palatal-plain': 'Kéo khóe miệng cười nhẹ, nâng mặt lưỡi',
  'palatal-aspirated': 'Nâng mặt lưỡi + bật luồng hơi sắc qua kẽ răng',
  'retroflex-plain': 'Uốn cong đầu lưỡi lên vòm miệng trên',
  'retroflex-aspirated': 'Uốn cong đầu lưỡi + bật mạnh luồng hơi ra ngoài',
  'dental-plain': 'Duỗi thẳng đầu lưỡi chạm mặt sau răng trên',
  'dental-aspirated': 'Đầu lưỡi thẳng sau răng trên + bật hơi sắc',
  'vowel-open': 'Khoang miệng mở thoáng, đầu lưỡi hạ thấp',
  'vowel-rounded-u': 'Môi chu tròn nhỏ như đang huýt sáo',
  'vowel-nasal-front': 'Đầu lưỡi chạm lợi trên (-n mũi trước)',
  'vowel-nasal-back': 'Cuống lưỡi nâng vang họng (-ng mũi sau)',
  'vowel-retroflex-er': 'Miệng mở nhẹ đồng thời uốn đầu lưỡi lên',
};

export function PinyinMouthSvg({ type, symbol }: PinyinMouthSvgProps) {
  const isAspirated = type.endsWith('-aspirated');
  const isRetroflex = type.startsWith('retroflex') || type === 'vowel-retroflex-er';
  const isRounded = type === 'vowel-rounded-u';
  const isNasalBack = type === 'vowel-nasal-back';
  const isNasalFront = type === 'vowel-nasal-front';
  const isDental = type.startsWith('dental');
  const isPalatal = type.startsWith('palatal');
  const isVelar = type.startsWith('velar');
  const isBilabial = type.startsWith('bilabial');
  const isLabiodental = type === 'labiodental';

  // Choose tongue SVG curve matching articulation place
  let tonguePath = 'M 74 114 Q 112 96 144 104 Q 158 108 164 116 L 164 128 L 74 128 Z';
  let contactPoint: { cx: number; cy: number } | null = null;

  if (isRetroflex) {
    // Curled upward tip toward hard palate
    tonguePath = 'M 72 114 Q 108 98 134 88 Q 146 72 138 62 Q 152 68 152 94 L 154 128 L 72 128 Z';
    contactPoint = { cx: 141, cy: 59 };
  } else if (isDental || isNasalFront) {
    // Flat tip pointing forward to upper teeth / alveolar ridge
    tonguePath = 'M 72 114 Q 114 98 148 84 Q 162 76 168 78 Q 166 92 152 128 L 72 128 Z';
    contactPoint = { cx: 168, cy: 76 };
  } else if (type.startsWith('alveolar')) {
    tonguePath = 'M 72 114 Q 114 98 146 78 Q 158 66 164 66 Q 162 88 150 128 L 72 128 Z';
    contactPoint = { cx: 163, cy: 64 };
  } else if (isPalatal) {
    // Blade raised high to hard palate, tip tucked down
    tonguePath = 'M 72 114 Q 108 72 140 68 Q 156 86 166 104 L 160 128 L 72 128 Z';
    contactPoint = { cx: 124, cy: 66 };
  } else if (isVelar || isNasalBack) {
    // Back of tongue raised to soft palate
    tonguePath = 'M 72 114 Q 84 68 112 72 Q 140 94 162 108 L 156 128 L 72 128 Z';
    contactPoint = { cx: 94, cy: 66 };
  } else if (isBilabial) {
    contactPoint = { cx: 184, cy: 82 };
  } else if (isLabiodental) {
    contactPoint = { cx: 180, cy: 86 };
  }

  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-[#D4AF37]/45 bg-[#FAF8F5] p-3 dark:bg-[#14171F]">
      <svg
        viewBox="0 0 240 146"
        className="h-32 w-full max-w-[230px]"
        role="img"
        aria-label={`Sơ đồ khẩu hình phát âm ${symbol}: ${DIAGRAM_CAPTIONS[type]}`}
      >
        {/* Outer subtle framing */}
        <rect
          x="4"
          y="4"
          width="232"
          height="138"
          rx="12"
          fill="none"
          stroke="#D4AF37"
          strokeOpacity="0.28"
          strokeWidth="1"
        />

        {/* Nasal cavity hint for -n / -ng finals */}
        {(isNasalFront || isNasalBack) && (
          <path
            d="M 86 42 Q 124 24 166 36"
            fill="none"
            stroke="#D4AF37"
            strokeWidth="2.2"
            strokeDasharray="4 3"
          />
        )}

        {/* Head / Palate profile (Navy #0F294A) */}
        <path
          d="M 60 32 Q 112 22 152 44 Q 170 54 178 68"
          fill="none"
          stroke="#0F294A"
          className="dark:stroke-[#FAF8F5]"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Upper lip & Upper teeth */}
        <path
          d={
            isRounded
              ? 'M 178 68 Q 192 66 194 76'
              : isBilabial
              ? 'M 178 68 Q 186 72 185 81'
              : 'M 178 68 Q 187 69 187 77'
          }
          fill="none"
          stroke="#0F294A"
          className="dark:stroke-[#FAF8F5]"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <rect
          x="171"
          y="69"
          width="6"
          height="11"
          rx="2"
          fill="#FAF8F5"
          stroke="#0F294A"
          strokeWidth="1.6"
        />

        {/* Lower jaw & Lower lip */}
        <path
          d={
            isRounded
              ? 'M 72 128 L 166 128 Q 186 112 194 94'
              : isBilabial
              ? 'M 72 128 L 166 128 Q 184 106 185 84'
              : isLabiodental
              ? 'M 72 128 L 166 128 Q 182 104 176 82'
              : 'M 72 128 L 166 128 Q 182 114 186 102'
          }
          fill="none"
          stroke="#0F294A"
          className="dark:stroke-[#FAF8F5]"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Tongue body (Gold #D4AF37 fill + Navy outline) */}
        <path
          d={tonguePath}
          fill="#D4AF37"
          fillOpacity="0.34"
          stroke="#D4AF37"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        {/* Active articulation touch point */}
        {contactPoint && (
          <circle
            cx={contactPoint.cx}
            cy={contactPoint.cy}
            r="4.5"
            fill="#D4AF37"
            stroke="#0F294A"
            strokeWidth="1.6"
          />
        )}

        {/* Aspiration airflow arrows + Paper test visual */}
        {isAspirated ? (
          <g>
            <path
              d="M 190 80 L 214 74 M 214 74 L 208 70 M 214 74 L 208 78"
              stroke="#D4AF37"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 190 88 L 218 88 M 218 88 L 212 84 M 218 88 L 212 92"
              stroke="#D4AF37"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 190 96 L 213 102 M 213 102 L 207 98 M 213 102 L 208 106"
              stroke="#D4AF37"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Tilted paper sheet blown by air */}
            <path
              d="M 224 62 L 231 94"
              stroke="#0F294A"
              className="dark:stroke-[#FAF8F5]"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <text
              x="196"
              y="125"
              fontSize="8.5"
              fontWeight="700"
              fill="#B45309"
              className="dark:fill-[#D4AF37]"
            >
              Bật hơi!
            </text>
          </g>
        ) : (
          <path
            d="M 190 88 Q 204 88 212 88"
            stroke="#0F294A"
            strokeOpacity="0.45"
            className="dark:stroke-[#FAF8F5]"
            strokeWidth="1.6"
            strokeDasharray="3 3"
          />
        )}

        {/* Rounded lips circle cue for ü/o/u */}
        {isRounded && (
          <ellipse
            cx="196"
            cy="85"
            rx="5"
            ry="8"
            fill="none"
            stroke="#D4AF37"
            strokeWidth="2.2"
          />
        )}
      </svg>

      <p className="text-center text-[11px] font-semibold leading-snug text-[#0F294A] dark:text-[#D4AF37]">
        {DIAGRAM_CAPTIONS[type]}
      </p>
    </div>
  );
}
