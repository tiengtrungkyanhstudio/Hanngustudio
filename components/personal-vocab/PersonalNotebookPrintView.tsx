'use client';

import React from 'react';
import { Printer, X } from 'lucide-react';
import type { PersonalVocabDeck, PersonalVocabItem } from '@/lib/personalVocabData';

interface PersonalNotebookPrintModalProps {
  open: boolean;
  onClose: () => void;
  decks: PersonalVocabDeck[];
  selectedDeckIds: string[];
  onToggleDeckId: (deckId: string) => void;
  onSelectAll: () => void;
  onPrintNow: () => void;
}

export function PersonalNotebookPrintModal({
  open,
  onClose,
  decks,
  selectedDeckIds,
  onToggleDeckId,
  onSelectAll,
  onPrintNow,
}: PersonalNotebookPrintModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="In hoặc xuất PDF tài liệu cá nhân"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#0F294A]/55 p-3 backdrop-blur-xs sm:p-5"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#D4AF37]/50 bg-[#FAF8F5] p-5 text-[#0F294A] shadow-xl dark:bg-[#14171F] dark:text-[#FAF8F5]">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
              Bản in A4 sạch · Xuất PDF
            </p>
            <h2 className="font-display text-lg font-bold">
              In / Xuất PDF Tài Liệu Của Tôi
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold">Chọn bộ tài liệu muốn in:</span>
            <button
              type="button"
              onClick={onSelectAll}
              className="font-bold text-[#0F294A] hover:underline dark:text-[#D4AF37] cursor-pointer"
            >
              Chọn tất cả ({decks.length})
            </button>
          </div>

          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {decks.map((deck) => {
              const checked = selectedDeckIds.includes(deck.id);
              return (
                <label
                  key={deck.id}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                    checked
                      ? 'border-[#D4AF37] bg-[var(--bg-surface)] font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleDeckId(deck.id)}
                      className="h-4 w-4 accent-[#0F294A]"
                    />
                    <span className="truncate">{deck.title}</span>
                  </div>
                </label>
              );
            })}
          </div>

          <p className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
            Khi hộp thoại in mở ra, hãy chọn <strong>&ldquo;Lưu dưới dạng PDF (Save as PDF)&rdquo;</strong>{' '}
            ở khổ giấy A4 để tải file ôn tập offline mang theo bên mình.
          </p>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 text-xs font-semibold cursor-pointer"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={selectedDeckIds.length === 0}
            onClick={onPrintNow}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#0F294A] px-4 text-xs font-bold text-[#FAF8F5] hover:bg-[#0A1D36] disabled:opacity-45 cursor-pointer"
          >
            <Printer className="h-4 w-4 text-[#D4AF37]" />
            <span>In / Lưu PDF ({selectedDeckIds.length} bộ)</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface PersonalNotebookPrintSheetProps {
  brandName: string;
  studentName: string;
  decks: PersonalVocabDeck[];
  itemsByDeck: Map<string, PersonalVocabItem[]>;
}

export function PersonalNotebookPrintSheet({
  brandName,
  studentName,
  decks,
  itemsByDeck,
}: PersonalNotebookPrintSheetProps) {
  if (decks.length === 0) return null;

  return (
    <div className="personal-print-sheet hidden print:block">
      <div className="border-b-2 border-[#0F294A] pb-3 mb-5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
          {brandName}
        </p>
        <h1 className="text-xl font-bold text-[#0F294A]">
          Tài Liệu Ôn Từ Vựng Cá Nhân — {studentName}
        </h1>
        <p className="mt-1 text-xs text-[#334155]">
          Bộ đang in: {decks.map((d) => d.title).join(' · ')}
        </p>
      </div>

      <div className="space-y-6">
        {decks.map((deck) => {
          const items = itemsByDeck.get(deck.id) ?? [];
          return (
            <section key={deck.id} className="break-inside-avoid-page">
              <div className="mb-2 flex items-baseline justify-between border-b border-[#D4AF37] pb-1">
                <h2 className="text-base font-bold text-[#0F294A]">{deck.title}</h2>
                <span className="text-xs text-[#475569]">{items.length} từ</span>
              </div>
              {deck.description && (
                <p className="mb-2 text-xs text-[#475569]">{deck.description}</p>
              )}

              <table className="w-full border-collapse text-left text-[11px]">
                <thead>
                  <tr className="bg-[#0F294A] text-white">
                    <th className="border border-[#0F294A] px-2 py-1.5 font-semibold">Chữ Hán</th>
                    <th className="border border-[#0F294A] px-2 py-1.5 font-semibold">Pinyin</th>
                    <th className="border border-[#0F294A] px-2 py-1.5 font-semibold">Hán Việt</th>
                    <th className="border border-[#0F294A] px-2 py-1.5 font-semibold">Nghĩa</th>
                    <th className="border border-[#0F294A] px-2 py-1.5 font-semibold">
                      Mẫu gốc HSK 1 → Câu biến tấu HSK 1+
                    </th>
                    <th className="border border-[#0F294A] px-2 py-1.5 font-semibold">Ghi chú</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} className="break-inside-avoid border-b border-[#CBD5E1]">
                      <td className="border border-[#CBD5E1] px-2 py-1.5 text-sm font-bold text-[#0F294A]">
                        {item.hanzi}
                      </td>
                      <td className="border border-[#CBD5E1] px-2 py-1.5 text-[#0F294A]">
                        {item.pinyin}
                      </td>
                      <td className="border border-[#CBD5E1] px-2 py-1.5 text-[#334155]">
                        {item.han_viet || '—'}
                      </td>
                      <td className="border border-[#CBD5E1] px-2 py-1.5 font-medium text-[#0F294A]">
                        {item.meaning}
                      </td>
                      <td className="border border-[#CBD5E1] px-2 py-1.5 leading-snug">
                        {item.hsk1_anchor && (
                          <p className="text-[#475569]">
                            <strong>Gốc HSK 1:</strong> {item.hsk1_anchor}
                          </p>
                        )}
                        {item.context_sentence && (
                          <p className="mt-0.5 text-[#0F294A]">
                            <strong>Biến tấu:</strong> {item.context_sentence}{' '}
                            {item.context_pinyin ? `(${item.context_pinyin})` : ''}{' '}
                            {item.context_meaning ? `— ${item.context_meaning}` : ''}
                          </p>
                        )}
                      </td>
                      <td className="border border-[#CBD5E1] px-2 py-1.5 text-[#334155]">
                        {[item.personal_note, item.memory_tip].filter(Boolean).join(' · ') || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          );
        })}
      </div>

      <div className="mt-6 border-t border-[#D4AF37] pt-2 text-center text-[11px] font-semibold text-[#0F294A]">
        Trang web được tạo bởi Trương Đức Kỳ Anh (张德棋英)
      </div>
    </div>
  );
}
