'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Edit3,
  Grid2X2,
  HelpCircle,
  Layers,
  Mic,
  Pin,
  PinOff,
  Plus,
  RotateCw,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import { BeijingPhoneticModal, type PhoneticTargetItem } from '@/components/BeijingPhoneticModal';
import { shuffleList } from '@/lib/hsk1SrsEngine';
import {
  buildDeckReflexQuestions,
  isPersonalItemDue,
  type PersonalReflexQuestion,
  type PersonalSrsRating,
  type PersonalVocabDeck,
  type PersonalVocabItem,
} from '@/lib/personalVocabData';

type StudyPaneTab = 'cards' | 'flashcard' | 'reflex' | 'match';

interface PersonalDeckStudyPaneProps {
  deck: PersonalVocabDeck;
  items: PersonalVocabItem[];
  beginnerSupport: boolean;
  onAddManualItem: (
    deckId: string,
    input: {
      hanzi: string;
      pinyin: string;
      han_viet: string;
      meaning: string;
      hsk1_anchor: string;
      context_sentence: string;
      context_pinyin: string;
      context_meaning: string;
      memory_tip: string;
      personal_note: string;
    }
  ) => Promise<void>;
  onUpdateItem: (item: PersonalVocabItem) => Promise<void>;
  onRateItemSrs: (itemId: string, rating: PersonalSrsRating) => Promise<void>;
  onRecordDrillResult: (itemId: string, isCorrect: boolean) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
  onDeleteDeck: (deckId: string) => Promise<void>;
}

const SOURCE_LABELS: Record<PersonalVocabDeck['source_type'], string> = {
  hsk1_base: 'Bộ gốc HSK 1 (3.0)',
  template: 'Bối cảnh mẫu Biến tấu HSK 1+',
  ai_custom: 'Biến tấu AI cá nhân hóa',
  manual: 'Tự biên soạn',
};

const STAGE_LABELS: Record<number, string> = {
  0: 'Mới / Cần ôn ngay',
  1: 'Ôn lại sau 1 ngày',
  2: 'Nhớ tạm · 3 ngày',
  3: 'Ổn định · 7 ngày',
  4: 'Vững · 14 ngày',
  5: 'Thuộc sâu · 30 ngày',
};

export function PersonalDeckStudyPane({
  deck,
  items,
  beginnerSupport,
  onAddManualItem,
  onUpdateItem,
  onRateItemSrs,
  onRecordDrillResult,
  onDeleteItem,
  onDeleteDeck,
}: PersonalDeckStudyPaneProps) {
  const { speak } = useBeijingTTS();
  const [paneTab, setPaneTab] = useState<StudyPaneTab>('cards');
  const [searchQuery, setSearchQuery] = useState('');
  const [micTarget, setMicTarget] = useState<PhoneticTargetItem | null>(null);

  // Add manual word form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newHanzi, setNewHanzi] = useState('');
  const [newPinyin, setNewPinyin] = useState('');
  const [newHanViet, setNewHanViet] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [newAnchor, setNewAnchor] = useState('');
  const [newSentence, setNewSentence] = useState('');
  const [newSentencePinyin, setNewSentencePinyin] = useState('');
  const [newSentenceMeaning, setNewSentenceMeaning] = useState('');
  const [newMemoryTip, setNewMemoryTip] = useState('');
  const [newPersonalNote, setNewPersonalNote] = useState('');
  const [savingAdd, setSavingAdd] = useState(false);

  // Edit item note / memory_tip inline
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editMemoryTip, setEditMemoryTip] = useState('');
  const [editPersonalNote, setEditPersonalNote] = useState('');

  // Safe inline confirmations (no window.confirm)
  const [confirmDeleteDeck, setConfirmDeleteDeck] = useState(false);
  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<string | null>(null);

  // Flashcard + SRS mode state
  const [flashcardOrderIds, setFlashcardOrderIds] = useState<string[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [srsFeedback, setSrsFeedback] = useState<string | null>(null);

  // Reflex drill mode state
  const [reflexQuestions, setReflexQuestions] = useState<PersonalReflexQuestion[]>([]);
  const [reflexIndex, setReflexIndex] = useState(0);
  const [reflexChoice, setReflexChoice] = useState<string | null>(null);
  const [reflexCorrectCount, setReflexCorrectCount] = useState(0);
  const [reflexFinished, setReflexFinished] = useState(false);

  // 5x2 Touch Match mode state
  const [matchRoundItems, setMatchRoundItems] = useState<PersonalVocabItem[]>([]);
  const [leftMatchCards, setLeftMatchCards] = useState<{ id: string; hanzi: string; pinyin: string }[]>([]);
  const [rightMatchCards, setRightMatchCards] = useState<{ id: string; meaning: string }[]>([]);
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongPair, setWrongPair] = useState<{ leftId: string; rightId: string } | null>(null);
  const [matchMistakes, setMatchMistakes] = useState(0);
  const wrongTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearWrongTimer = () => {
    if (wrongTimerRef.current) {
      clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearWrongTimer();
  }, []);

  const sortedItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = items.filter((item) => {
      if (!q) return true;
      return (
        item.hanzi.toLowerCase().includes(q) ||
        item.pinyin.toLowerCase().includes(q) ||
        item.han_viet.toLowerCase().includes(q) ||
        item.meaning.toLowerCase().includes(q) ||
        item.context_sentence.toLowerCase().includes(q) ||
        item.personal_note.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
      return a.srs_stage - b.srs_stage;
    });
  }, [items, searchQuery]);

  const dueCount = useMemo(
    () => items.filter((item) => isPersonalItemDue(item)).length,
    [items]
  );

  // Reset sub-modes cleanly when switching deck
  useEffect(() => {
    clearWrongTimer();
    setSearchQuery('');
    setShowAddForm(false);
    setEditingItemId(null);
    setConfirmDeleteDeck(false);
    setConfirmDeleteItemId(null);
    setFlashcardOrderIds([]);
    setCardIndex(0);
    setCardFlipped(false);
    setSrsFeedback(null);
    setReflexQuestions([]);
    setReflexIndex(0);
    setReflexChoice(null);
    setReflexCorrectCount(0);
    setReflexFinished(false);
    setMatchedIds([]);
    setSelectedLeftId(null);
    setWrongPair(null);
    setMatchMistakes(0);
  }, [deck.id]);

  // Snapshot flashcard order so rating a card never re-sorts the queue and skips the next card
  const buildSortedFlashcardIds = () =>
    [...items]
      .sort((a, b) => {
        const aDue = isPersonalItemDue(a) ? 0 : 1;
        const bDue = isPersonalItemDue(b) ? 0 : 1;
        if (aDue !== bDue) return aDue - bDue;
        if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
        return a.srs_stage - b.srs_stage;
      })
      .map((x) => x.id);

  const flashcardQueue = useMemo(() => {
    const itemMap = new Map(items.map((x) => [x.id, x]));
    if (flashcardOrderIds.length > 0) {
      const ordered = flashcardOrderIds
        .map((id) => itemMap.get(id))
        .filter((x): x is PersonalVocabItem => Boolean(x));
      const seen = new Set(ordered.map((x) => x.id));
      for (const item of items) {
        if (!seen.has(item.id)) ordered.push(item);
      }
      if (ordered.length > 0) return ordered;
    }
    return [...items].sort((a, b) => {
      const aDue = isPersonalItemDue(a) ? 0 : 1;
      const bDue = isPersonalItemDue(b) ? 0 : 1;
      if (aDue !== bDue) return aDue - bDue;
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
      return a.srs_stage - b.srs_stage;
    });
  }, [flashcardOrderIds, items]);

  const activeFlashcard =
    flashcardQueue.length > 0
      ? flashcardQueue[cardIndex % flashcardQueue.length] ?? flashcardQueue[0]
      : null;

  const startFlashcardSession = () => {
    setFlashcardOrderIds(buildSortedFlashcardIds());
    setCardIndex(0);
    setCardFlipped(false);
    setSrsFeedback(null);
    setPaneTab('flashcard');
  };

  const startReflexSession = () => {
    clearWrongTimer();
    const built = buildDeckReflexQuestions(items, Math.min(10, Math.max(items.length, 1)));
    setReflexQuestions(built);
    setReflexIndex(0);
    setReflexChoice(null);
    setReflexCorrectCount(0);
    setReflexFinished(false);
    setPaneTab('reflex');
  };

  const startMatchRound = () => {
    clearWrongTimer();
    const picked = shuffleList(items).slice(0, Math.min(5, items.length));
    setMatchRoundItems(picked);
    setLeftMatchCards(
      shuffleList(picked.map((x) => ({ id: x.id, hanzi: x.hanzi, pinyin: x.pinyin })))
    );
    setRightMatchCards(
      shuffleList(picked.map((x) => ({ id: x.id, meaning: x.meaning })))
    );
    setSelectedLeftId(null);
    setMatchedIds([]);
    setWrongPair(null);
    setMatchMistakes(0);
    setPaneTab('match');
  };

  const handleSaveManualWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHanzi.trim() || !newMeaning.trim()) return;
    setSavingAdd(true);
    try {
      await onAddManualItem(deck.id, {
        hanzi: newHanzi,
        pinyin: newPinyin,
        han_viet: newHanViet,
        meaning: newMeaning,
        hsk1_anchor: newAnchor,
        context_sentence: newSentence,
        context_pinyin: newSentencePinyin,
        context_meaning: newSentenceMeaning,
        memory_tip: newMemoryTip,
        personal_note: newPersonalNote,
      });
      setNewHanzi('');
      setNewPinyin('');
      setNewHanViet('');
      setNewMeaning('');
      setNewAnchor('');
      setNewSentence('');
      setNewSentencePinyin('');
      setNewSentenceMeaning('');
      setNewMemoryTip('');
      setNewPersonalNote('');
      setShowAddForm(false);
    } finally {
      setSavingAdd(false);
    }
  };

  const handleSaveInlineNote = async (item: PersonalVocabItem) => {
    await onUpdateItem({
      ...item,
      memory_tip: editMemoryTip.trim(),
      personal_note: editPersonalNote.trim(),
      updated_at: new Date().toISOString(),
    });
    setEditingItemId(null);
  };

  const handleRateFlashcard = async (rating: PersonalSrsRating) => {
    if (!activeFlashcard) return;
    await onRateItemSrs(activeFlashcard.id, rating);
    const labelMap: Record<PersonalSrsRating, string> = {
      forgot: 'Đặt lại mốc 0 · Sẽ nhắc lại ngay',
      hard: 'Khó · Hẹn ôn sau 1 ngày',
      good: 'Tạm nhớ · Hẹn ôn sau 3 ngày',
      easy: 'Rất thuộc · Kéo giãn 7–30 ngày',
    };
    setSrsFeedback(labelMap[rating]);
    setCardFlipped(false);
    setCardIndex((prev) =>
      flashcardQueue.length <= 1 ? 0 : (prev + 1) % flashcardQueue.length
    );
  };

  const handleSelectReflexOption = async (opt: string) => {
    const q = reflexQuestions[reflexIndex];
    if (!q || reflexChoice !== null) return;
    setReflexChoice(opt);
    const ok = opt === q.correctAnswer;
    if (ok) {
      setReflexCorrectCount((c) => c + 1);
    }
    await onRecordDrillResult(q.itemId, ok);
  };

  const handleSelectRightMatch = (rightId: string) => {
    if (!selectedLeftId || matchedIds.includes(rightId)) return;
    clearWrongTimer();
    if (selectedLeftId === rightId) {
      const nextMatched = [...matchedIds, rightId];
      setMatchedIds(nextMatched);
      setSelectedLeftId(null);
      setWrongPair(null);
      void onRecordDrillResult(rightId, true);
    } else {
      setMatchMistakes((m) => m + 1);
      setWrongPair({ leftId: selectedLeftId, rightId });
      void onRecordDrillResult(selectedLeftId, false);
      wrongTimerRef.current = setTimeout(() => {
        setWrongPair(null);
        setSelectedLeftId(null);
        wrongTimerRef.current = null;
      }, 650);
    }
  };

  return (
    <div className="space-y-5">
      {/* Deck Info & Controls Header */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-[#D4AF37]/50 bg-[#0F294A] px-2.5 py-0.5 text-[11px] font-bold text-[#D4AF37]">
                {SOURCE_LABELS[deck.source_type]}
              </span>
              <span className="font-mono-tabular text-xs font-semibold text-[var(--text-muted)]">
                {items.length} từ · {dueCount} từ cần ôn hôm nay
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              {deck.title}
            </h2>
            {deck.description && (
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                {deck.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Tự thêm từ</span>
            </button>

            {!confirmDeleteDeck ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteDeck(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--text-muted)] hover:border-[#D97706] hover:text-[#B45309] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Xóa bộ này</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 rounded-lg border border-[#D97706] bg-[#FFFBEB] px-2.5 py-1 dark:bg-[#78350F]/25">
                <span className="text-[11px] font-semibold text-[#92400E] dark:text-[#FCD34D]">
                  Xác nhận xóa bộ?
                </span>
                <button
                  type="button"
                  onClick={() => void onDeleteDeck(deck.id)}
                  className="rounded bg-[#D97706] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                >
                  Xóa
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteDeck(false)}
                  className="rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Manual Word Form */}
        {showAddForm && (
          <form
            onSubmit={(e) => void handleSaveManualWord(e)}
            className="mt-4 space-y-3 rounded-xl border border-[#D4AF37]/50 bg-[var(--bg-canvas)] p-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F294A] dark:text-[#D4AF37]">
                Thêm từ mới vào bộ &ldquo;{deck.title}&rdquo;
              </h3>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-xs text-[var(--text-muted)] hover:text-[#0F294A] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <input
                type="text"
                required
                value={newHanzi}
                onChange={(e) => setNewHanzi(e.target.value)}
                placeholder="Chữ Hán * (vd: 烤面包)"
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm"
              />
              <input
                type="text"
                value={newPinyin}
                onChange={(e) => setNewPinyin(e.target.value)}
                placeholder="Pinyin (vd: kǎo miànbāo)"
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm"
              />
              <input
                type="text"
                value={newHanViet}
                onChange={(e) => setNewHanViet(e.target.value)}
                placeholder="Hán Việt (vd: khảo diện bao)"
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm"
              />
              <input
                type="text"
                required
                value={newMeaning}
                onChange={(e) => setNewMeaning(e.target.value)}
                placeholder="Nghĩa tiếng Việt *"
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={newAnchor}
                onChange={(e) => setNewAnchor(e.target.value)}
                placeholder="Mẫu gốc HSK 1 neo (vd: 我喜欢吃面包。)"
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm"
              />
              <input
                type="text"
                value={newSentence}
                onChange={(e) => setNewSentence(e.target.value)}
                placeholder="Câu biến tấu HSK 1+ (chữ Hán)"
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm"
              />
              <input
                type="text"
                value={newSentencePinyin}
                onChange={(e) => setNewSentencePinyin(e.target.value)}
                placeholder="Pinyin câu biến tấu"
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm"
              />
              <input
                type="text"
                value={newSentenceMeaning}
                onChange={(e) => setNewSentenceMeaning(e.target.value)}
                placeholder="Nghĩa tiếng Việt câu biến tấu"
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={newMemoryTip}
                onChange={(e) => setNewMemoryTip(e.target.value)}
                placeholder="Mẹo nhớ nhanh (bộ thủ / ngữ cảnh)"
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm"
              />
              <input
                type="text"
                value={newPersonalNote}
                onChange={(e) => setNewPersonalNote(e.target.value)}
                placeholder="Ghi chú riêng của bạn"
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={savingAdd}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 text-xs font-bold text-[#FAF8F5] cursor-pointer disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>{savingAdd ? 'Đang lưu...' : 'Lưu vào bộ này'}</span>
              </button>
            </div>
          </form>
        )}

        {/* 4 Built-in Modes inside the open deck */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border-hairline)] pt-4">
          <button
            type="button"
            onClick={() => setPaneTab('cards')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold cursor-pointer ${
              paneTab === 'cards'
                ? 'bg-[#0F294A] text-[#FAF8F5]'
                : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Từ vựng &amp; So sánh Biến tấu ({items.length})</span>
          </button>

          <button
            type="button"
            disabled={items.length === 0}
            onClick={startFlashcardSession}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold cursor-pointer disabled:opacity-45 ${
              paneTab === 'flashcard'
                ? 'bg-[#0F294A] text-[#FAF8F5]'
                : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
            }`}
          >
            <Layers className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Lật thẻ &amp; Chấm SRS</span>
          </button>

          <button
            type="button"
            disabled={items.length === 0}
            onClick={startReflexSession}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold cursor-pointer disabled:opacity-45 ${
              paneTab === 'reflex'
                ? 'bg-[#0F294A] text-[#FAF8F5]'
                : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
            }`}
          >
            <HelpCircle className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Phản xạ biến tấu</span>
          </button>

          <button
            type="button"
            disabled={items.length < 2}
            onClick={startMatchRound}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold cursor-pointer disabled:opacity-45 ${
              paneTab === 'match'
                ? 'bg-[#0F294A] text-[#FAF8F5]'
                : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
            }`}
          >
            <Grid2X2 className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Ghép cặp nhanh 5×2</span>
          </button>
        </div>
      </section>

      {/* TAB 1: Word Cards List with 2-Line Comparison */}
      {paneTab === 'cards' && (
        <div className="space-y-4">
          {items.length > 0 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm nhanh chữ Hán, Pinyin, nghĩa hoặc ghi chú trong bộ này..."
                className="min-h-[42px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-10 pr-4 text-sm text-[var(--text-ink)]"
              />
            </div>
          )}

          {sortedItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
              <p className="text-sm font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                {items.length === 0
                  ? 'Bộ tài liệu này chưa có từ nào.'
                  : 'Không tìm thấy từ phù hợp trong bộ này.'}
              </p>
              {items.length === 0 && (
                <button
                  type="button"
                  onClick={() => setShowAddForm(true)}
                  className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 text-xs font-bold text-[#0F294A] cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Thêm từ đầu tiên</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {sortedItems.map((item) => {
                const isEditing = editingItemId === item.id;
                const due = isPersonalItemDue(item);
                return (
                  <article
                    key={item.id}
                    className={`rounded-2xl border bg-[var(--bg-surface)] p-4 sm:p-5 ${
                      item.is_pinned
                        ? 'border-[#D4AF37]'
                        : 'border-[var(--border-hairline)]'
                    }`}
                  >
                    {/* Top Row: Hanzi + Pinyin/HanViet/Meaning + Actions */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <span className="font-hanzi text-3xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                          {item.hanzi}
                        </span>

                        {beginnerSupport ? (
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="text-base font-bold text-[#0F294A] dark:text-[#D4AF37]">
                              {item.pinyin}
                            </span>
                            {item.han_viet && (
                              <span className="rounded bg-[var(--bg-canvas)] px-2 py-0.5 text-xs font-semibold text-[var(--text-muted)]">
                                {item.han_viet}
                              </span>
                            )}
                            <span className="text-sm font-bold text-[#0D9488]">
                              — {item.meaning}
                            </span>
                          </div>
                        ) : (
                          <span className="rounded bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)]">
                            Đang ẩn Pinyin &amp; Nghĩa (Thử thách nhớ chữ)
                          </span>
                        )}
                      </div>

                      {/* Audio 1.0x / 0.75x + Mic + Pin + Edit + Delete */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => speak(item.hanzi, { rate: 1.0 })}
                          title="Nghe từ tốc độ 1.0x"
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                        >
                          <Volume2 className="h-3.5 w-3.5 text-[#D4AF37]" />
                          <span>1.0x</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => speak(item.hanzi, { rate: 0.75 })}
                          title="Nghe từ chậm 0.75x"
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-semibold text-[var(--text-muted)] hover:border-[#D4AF37] cursor-pointer"
                        >
                          <span>0.75x</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setMicTarget({
                              hanzi: item.context_sentence || item.hanzi,
                              pinyin: item.context_pinyin || item.pinyin,
                              meaning: item.context_meaning || item.meaning,
                            })
                          }
                          title="Luyện nói & AI chấm phát âm Bắc Kinh"
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#0F294A] px-2.5 text-xs font-bold text-[#FAF8F5] hover:bg-[#0A1D36] cursor-pointer"
                        >
                          <Mic className="h-3.5 w-3.5 text-[#D4AF37]" />
                          <span>Nói AI</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateItem({
                              ...item,
                              is_pinned: !item.is_pinned,
                              updated_at: new Date().toISOString(),
                            })
                          }
                          title={item.is_pinned ? 'Bỏ ghim từ' : 'Ghim từ quan trọng lên đầu'}
                          className={`inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border cursor-pointer ${
                            item.is_pinned
                              ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#B45309] dark:text-[#D4AF37]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:border-[#D4AF37]'
                          }`}
                        >
                          {item.is_pinned ? (
                            <PinOff className="h-3.5 w-3.5" />
                          ) : (
                            <Pin className="h-3.5 w-3.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              setEditingItemId(null);
                            } else {
                              setEditingItemId(item.id);
                              setEditMemoryTip(item.memory_tip);
                              setEditPersonalNote(item.personal_note);
                            }
                          }}
                          title="Sửa mẹo nhớ / ghi chú cá nhân"
                          className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:border-[#D4AF37] hover:text-[#0F294A] cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>

                        {confirmDeleteItemId === item.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteItemId(null);
                                void onDeleteItem(item.id);
                              }}
                              className="rounded bg-[#D97706] px-2 py-1 text-[11px] font-bold text-white cursor-pointer"
                            >
                              Xóa
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteItemId(null)}
                              className="rounded border border-[var(--border-hairline)] px-2 py-1 text-[11px] cursor-pointer"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteItemId(item.id)}
                            title="Xóa từ khỏi bộ này"
                            className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:border-[#D97706] hover:text-[#B45309] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 2 Crisp Comparison Lines */}
                    <div className="mt-3 space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
                      {item.hsk1_anchor && (
                        <div className="flex flex-wrap items-baseline gap-2 text-xs">
                          <span className="shrink-0 rounded bg-[#0F294A]/10 px-2 py-0.5 font-bold text-[#0F294A] dark:bg-[#0F294A] dark:text-[#FAF8F5]">
                            Gốc HSK 1
                          </span>
                          <span className="text-[var(--text-ink)]">{item.hsk1_anchor}</span>
                        </div>
                      )}

                      {item.context_sentence && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="shrink-0 rounded bg-[#D4AF37]/20 px-2 py-0.5 font-bold text-[#92400E] dark:text-[#D4AF37]">
                                Biến tấu HSK 1+
                              </span>
                              <span className="font-hanzi text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                                {item.context_sentence}
                              </span>
                            </div>
                            {beginnerSupport && (
                              <p className="text-xs text-[var(--text-muted)]">
                                {item.context_pinyin}{' '}
                                {item.context_meaning ? `— ${item.context_meaning}` : ''}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => speak(item.context_sentence, { rate: 1.0 })}
                              className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-[11px] font-semibold cursor-pointer hover:border-[#D4AF37]"
                            >
                              <Volume2 className="h-3 w-3 text-[#D4AF37]" />
                              <span>Nghe câu 1.0x</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => speak(item.context_sentence, { rate: 0.75 })}
                              className="inline-flex min-h-[30px] items-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-[11px] font-semibold text-[var(--text-muted)] cursor-pointer hover:border-[#D4AF37]"
                            >
                              <span>0.75x</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Memory tip, Personal Note & SRS Badge */}
                    {!isEditing ? (
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="space-y-0.5 text-[var(--text-muted)]">
                          {item.memory_tip && (
                            <p>
                              <strong className="text-[#0F294A] dark:text-[#D4AF37]">
                                Mẹo nhớ:
                              </strong>{' '}
                              {item.memory_tip}
                            </p>
                          )}
                          {item.personal_note && (
                            <p>
                              <strong className="text-[#0D9488]">Ghi chú của tôi:</strong>{' '}
                              {item.personal_note}
                            </p>
                          )}
                        </div>

                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            due
                              ? 'bg-[#D97706]/15 text-[#B45309] dark:text-[#FBBF24]'
                              : 'bg-[#0D9488]/15 text-[#0F766E] dark:text-[#5EEAD4]'
                          }`}
                        >
                          Mốc {item.srs_stage}/5 · {STAGE_LABELS[item.srs_stage] ?? 'SRS'}
                        </span>
                      </div>
                    ) : (
                      <div className="mt-3 space-y-2 rounded-xl border border-[#D4AF37]/50 bg-[var(--bg-canvas)] p-3">
                        <input
                          type="text"
                          value={editMemoryTip}
                          onChange={(e) => setEditMemoryTip(e.target.value)}
                          placeholder="Mẹo nhớ..."
                          className="min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs"
                        />
                        <input
                          type="text"
                          value={editPersonalNote}
                          onChange={(e) => setEditPersonalNote(e.target.value)}
                          placeholder="Ghi chú riêng của bạn (vd: sếp hay nói câu này lúc kiểm hàng)..."
                          className="min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingItemId(null)}
                            className="min-h-[34px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs cursor-pointer"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSaveInlineNote(item)}
                            className="min-h-[34px] rounded-lg bg-[#0F294A] px-3 text-xs font-bold text-white cursor-pointer"
                          >
                            Lưu ghi chú
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Flashcard Flip + 4 SRS Ratings */}
      {paneTab === 'flashcard' && activeFlashcard && (
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono-tabular font-bold text-[#0F294A] dark:text-[#D4AF37]">
              Thẻ {(cardIndex % flashcardQueue.length) + 1} / {flashcardQueue.length} · Mốc SRS{' '}
              {activeFlashcard.srs_stage}/5
            </span>
            {srsFeedback && (
              <span className="rounded-md bg-[#0D9488]/15 px-2.5 py-1 font-semibold text-[#0D9488]">
                {srsFeedback}
              </span>
            )}
          </div>

          <div className="mx-auto max-w-xl rounded-2xl border border-[#D4AF37]/50 bg-[var(--bg-canvas)] p-6 text-center">
            <p className="font-hanzi text-5xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              {activeFlashcard.hanzi}
            </p>

            {beginnerSupport && !cardFlipped && (
              <p className="mt-2 text-base font-semibold text-[#D4AF37]">
                {activeFlashcard.pinyin}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => speak(activeFlashcard.hanzi, { rate: 1.0 })}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold cursor-pointer hover:border-[#D4AF37]"
              >
                <Volume2 className="h-4 w-4 text-[#D4AF37]" />
                <span>Nghe 1.0x</span>
              </button>
              <button
                type="button"
                onClick={() => speak(activeFlashcard.hanzi, { rate: 0.75 })}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-muted)] cursor-pointer hover:border-[#D4AF37]"
              >
                <span>Nghe chậm 0.75x</span>
              </button>
              <button
                type="button"
                onClick={() => setCardFlipped((f) => !f)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 text-xs font-bold text-[#FAF8F5] cursor-pointer"
              >
                <RotateCw className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>{cardFlipped ? 'Ẩn mặt sau' : 'Lật xem nghĩa & câu'}</span>
              </button>
            </div>

            {cardFlipped && (
              <div className="mt-5 space-y-2.5 border-t border-[var(--border-hairline)] pt-4 text-left text-xs">
                <p className="text-center text-base font-bold text-[#0D9488]">
                  {activeFlashcard.pinyin}
                  {activeFlashcard.han_viet ? ` · ${activeFlashcard.han_viet}` : ''} —{' '}
                  {activeFlashcard.meaning}
                </p>

                {activeFlashcard.hsk1_anchor && (
                  <p className="rounded-lg bg-[var(--bg-surface)] px-3 py-2">
                    <strong>Gốc HSK 1:</strong> {activeFlashcard.hsk1_anchor}
                  </p>
                )}

                {activeFlashcard.context_sentence && (
                  <div className="rounded-lg bg-[var(--bg-surface)] px-3 py-2 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-hanzi text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                        <strong>Biến tấu:</strong> {activeFlashcard.context_sentence}
                      </span>
                      <button
                        type="button"
                        onClick={() => speak(activeFlashcard.context_sentence, { rate: 1.0 })}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D4AF37] cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>Đọc câu</span>
                      </button>
                    </div>
                    <p className="text-[var(--text-muted)]">
                      {activeFlashcard.context_pinyin} — {activeFlashcard.context_meaning}
                    </p>
                  </div>
                )}

                {activeFlashcard.memory_tip && (
                  <p className="text-[var(--text-muted)]">
                    <strong>Mẹo nhớ:</strong> {activeFlashcard.memory_tip}
                  </p>
                )}
              </div>
            )}

            {/* 4 SRS Rating Buttons */}
            <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <button
                type="button"
                onClick={() => void handleRateFlashcard('forgot')}
                className="min-h-[44px] rounded-xl border border-[#D97706] bg-[#FFFBEB] px-3 text-xs font-bold text-[#92400E] hover:bg-[#FEF3C7] dark:bg-[#78350F]/25 dark:text-[#FCD34D] cursor-pointer"
              >
                Quên (Ôn lại ngay)
              </button>
              <button
                type="button"
                onClick={() => void handleRateFlashcard('hard')}
                className="min-h-[44px] rounded-xl border border-[#D4AF37]/60 bg-[var(--bg-surface)] px-3 text-xs font-bold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
              >
                Khó (1 ngày)
              </button>
              <button
                type="button"
                onClick={() => void handleRateFlashcard('good')}
                className="min-h-[44px] rounded-xl border border-[#0D9488]/60 bg-[#F0FDFA] px-3 text-xs font-bold text-[#0F766E] hover:bg-[#CCFBF1] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4] cursor-pointer"
              >
                Tạm nhớ (3 ngày)
              </button>
              <button
                type="button"
                onClick={() => void handleRateFlashcard('easy')}
                className="min-h-[44px] rounded-xl bg-[#0D9488] px-3 text-xs font-bold text-white hover:bg-[#0F766E] cursor-pointer"
              >
                Rất thuộc (7–30 ngày)
              </button>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: Contextual Reflex Drill */}
      {paneTab === 'reflex' && (
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
          {reflexQuestions.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">Chưa đủ từ để tạo bài tập phản xạ.</p>
          ) : reflexFinished ? (
            <div className="mx-auto max-w-lg space-y-4 py-4 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#0D9488]" />
              <h3 className="font-display text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                Hoàn thành phản xạ biến tấu: {reflexCorrectCount}/{reflexQuestions.length} câu đúng
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Kết quả đã tự động ghi nhận vào lịch SRS riêng của bộ &ldquo;{deck.title}&rdquo;.
              </p>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={startReflexSession}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 text-xs font-bold text-[#FAF8F5] cursor-pointer"
                >
                  <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                  <span>Làm lượt phản xạ mới</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaneTab('cards')}
                  className="inline-flex min-h-[42px] items-center rounded-lg border border-[var(--border-hairline)] px-4 text-xs font-semibold cursor-pointer"
                >
                  Về danh sách từ
                </button>
              </div>
            </div>
          ) : (
            (() => {
              const q = reflexQuestions[reflexIndex];
              if (!q) return null;
              return (
                <div className="mx-auto max-w-xl space-y-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
                    <span>
                      Câu {reflexIndex + 1} / {reflexQuestions.length}
                    </span>
                    <span className="text-[#0D9488]">Đúng: {reflexCorrectCount}</span>
                  </div>

                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center space-y-3">
                    <p className="text-xs font-bold text-[#0F294A] dark:text-[#D4AF37]">
                      {q.prompt}
                    </p>

                    {q.kind === 'context_fill' && q.sentenceWithBlank ? (
                      <p className="font-hanzi text-2xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                        {q.sentenceWithBlank}
                      </p>
                    ) : q.kind === 'hanzi_pinyin_trap' ? (
                      <p className="font-hanzi text-4xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                        {q.hanziTarget}
                      </p>
                    ) : null}

                    <div className="flex justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => speak(q.audioText, { rate: 1.0 })}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 text-xs font-bold text-[#FAF8F5] cursor-pointer"
                      >
                        <Volume2 className="h-4 w-4 text-[#D4AF37]" />
                        <span>Nghe 1.0x</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => speak(q.audioText, { rate: 0.75 })}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold cursor-pointer"
                      >
                        <span>Chậm 0.75x</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {q.options.map((opt) => {
                      const picked = reflexChoice === opt;
                      const isCorrectOpt = opt === q.correctAnswer;
                      let btnStyle =
                        'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]';

                      if (reflexChoice !== null) {
                        if (isCorrectOpt) {
                          btnStyle = 'border-[#0D9488] bg-[#0D9488]/15 text-[#0F766E] dark:text-[#5EEAD4]';
                        } else if (picked) {
                          btnStyle = 'border-[#D97706] bg-[#D97706]/15 text-[#92400E] dark:text-[#FCD34D]';
                        }
                      }

                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={reflexChoice !== null}
                          onClick={() => void handleSelectReflexOption(opt)}
                          className={`min-h-[48px] rounded-xl border px-4 py-2.5 text-sm font-bold transition-colors cursor-pointer ${btnStyle}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {reflexChoice !== null && (
                    <div
                      className={`rounded-xl border p-3.5 text-xs ${
                        reflexChoice === q.correctAnswer
                          ? 'border-[#0D9488]/50 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0D9488]/15 dark:text-[#5EEAD4]'
                          : 'border-[#D97706]/50 bg-[#FFFBEB] text-[#92400E] dark:bg-[#78350F]/25 dark:text-[#FCD34D]'
                      }`}
                    >
                      <p className="font-bold">
                        {reflexChoice === q.correctAnswer
                          ? 'Chính xác!'
                          : `Chưa đúng · Đáp án chuẩn: ${q.correctAnswer}`}
                      </p>
                      <p className="mt-1">{q.explanation}</p>
                      <button
                        type="button"
                        onClick={() => {
                          if (reflexIndex + 1 >= reflexQuestions.length) {
                            setReflexFinished(true);
                          } else {
                            setReflexIndex((i) => i + 1);
                            setReflexChoice(null);
                          }
                        }}
                        className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 text-xs font-bold text-white cursor-pointer"
                      >
                        <span>
                          {reflexIndex + 1 >= reflexQuestions.length
                            ? 'Xem tổng kết'
                            : 'Câu tiếp theo'}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#D4AF37]" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })()
          )}
        </section>
      )}

      {/* TAB 4: Touch-Friendly 5x2 Match Pairs */}
      {paneTab === 'match' && (
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                Ghép Cặp Nhanh ({matchRoundItems.length}×2) — Chạm nối Chữ Hán &amp; Nghĩa
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Chạm 1 thẻ bên trái rồi chạm nghĩa đúng bên phải (tương thích iPad &amp; điện thoại).
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-bold">
              <span className="text-[#0D9488]">
                Đã ghép: {matchedIds.length}/{matchRoundItems.length}
              </span>
              {matchMistakes > 0 && (
                <span className="text-[#D97706]">Nhầm: {matchMistakes}</span>
              )}
              <button
                type="button"
                onClick={startMatchRound}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-bold cursor-pointer hover:border-[#D4AF37]"
              >
                Trộn vòng mới
              </button>
            </div>
          </div>

          {matchedIds.length >= matchRoundItems.length && matchRoundItems.length > 0 ? (
            <div className="rounded-xl border border-[#0D9488]/45 bg-[#F0FDFA] p-6 text-center dark:bg-[#0D9488]/15">
              <CheckCircle2 className="mx-auto h-9 w-9 text-[#0D9488]" />
              <p className="mt-2 font-display text-lg font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                Tuyệt vời! Bạn đã ghép xong toàn bộ cặp từ trong bộ này.
              </p>
              <button
                type="button"
                onClick={startMatchRound}
                className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 text-xs font-bold text-white cursor-pointer"
              >
                <span>Chơi lượt ghép mới</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-5">
              <div className="space-y-2.5">
                {leftMatchCards.map((card) => {
                  const isDone = matchedIds.includes(card.id);
                  const isSelected = selectedLeftId === card.id;
                  const isWrong = wrongPair?.leftId === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      disabled={isDone}
                      onClick={() => {
                        clearWrongTimer();
                        setWrongPair(null);
                        setSelectedLeftId(card.id);
                        speak(card.hanzi, { rate: 1.0 });
                      }}
                      className={`flex min-h-[56px] w-full flex-col items-center justify-center rounded-xl border px-3 py-2 text-center transition-colors cursor-pointer ${
                        isDone
                          ? 'border-[#0D9488]/40 bg-[#0D9488]/10 opacity-45'
                          : isWrong
                          ? 'border-[#D97706] bg-[#D97706]/15'
                          : isSelected
                          ? 'border-[#D4AF37] bg-[#0F294A] text-[#FAF8F5]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[#D4AF37]'
                      }`}
                    >
                      <span className="font-hanzi text-xl font-bold">{card.hanzi}</span>
                      {beginnerSupport && (
                        <span className="text-[11px] opacity-80">{card.pinyin}</span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2.5">
                {rightMatchCards.map((card) => {
                  const isDone = matchedIds.includes(card.id);
                  const isWrong = wrongPair?.rightId === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      disabled={isDone || !selectedLeftId}
                      onClick={() => handleSelectRightMatch(card.id)}
                      className={`flex min-h-[56px] w-full items-center justify-center rounded-xl border px-3 py-2 text-center text-xs font-bold transition-colors cursor-pointer sm:text-sm ${
                        isDone
                          ? 'border-[#0D9488]/40 bg-[#0D9488]/10 text-[#0D9488] opacity-45'
                          : isWrong
                          ? 'border-[#D97706] bg-[#D97706]/15 text-[#92400E]'
                          : selectedLeftId
                          ? 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                      }`}
                    >
                      <span>{card.meaning}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      <BeijingPhoneticModal target={micTarget} onClose={() => setMicTarget(null)} />
    </div>
  );
}
