'use client';

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { BeijingPhoneticRecorder } from '@/components/BeijingPhoneticRecorder';

export interface PhoneticTargetItem {
  hanzi: string;
  pinyin?: string;
  meaning?: string;
}

interface BeijingPhoneticModalProps {
  target: PhoneticTargetItem | null;
  onClose: () => void;
}

export function BeijingPhoneticModal({ target, onClose }: BeijingPhoneticModalProps) {
  useEffect(() => {
    if (!target) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, target]);

  if (!target || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Luyện đọc & Chấm ngữ âm: ${target.hanzi}`}
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#0F294A]/70 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border-2 border-[#D4AF37] bg-[var(--bg-surface)] p-4 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0F294A] dark:text-[#D4AF37]">
            Phòng Thu Chấm Ngữ Âm Bắc Kinh
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ luyện đọc"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <BeijingPhoneticRecorder
          targetSentence={target.hanzi}
          targetPinyin={target.pinyin}
          meaning={target.meaning}
          autoFocus
        />
      </div>
    </div>,
    document.body
  );
}
