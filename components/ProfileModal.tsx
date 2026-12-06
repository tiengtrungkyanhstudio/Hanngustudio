'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { ProfileAccountPanel } from '@/components/ProfileAccountPanel';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
}

export function ProfileModal({ open, onClose }: ProfileModalProps) {
  const { user } = useAuth();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !user) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-3 backdrop-blur-xs sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        className="my-auto w-full max-w-xl max-h-[85dvh] overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
          <h2
            id="profile-modal-title"
            className="font-display text-lg font-bold text-[var(--text-ink)]"
          >
            Hồ sơ cá nhân
          </h2>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng hồ sơ cá nhân"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-ink)] shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ProfileAccountPanel mode="modal" onCloseModal={onClose} />
      </div>
    </div>
  );
}
