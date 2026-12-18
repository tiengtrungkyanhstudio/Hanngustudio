'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookMarked,
  CheckCircle2,
  Eye,
  EyeOff,
  FolderPlus,
  Layers,
  LogIn,
  Printer,
  Sparkles,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { QuickGuideButton } from '@/components/QuickGuideButton';
import { QuickSignInModal } from '@/components/QuickSignInModal';
import { VietQrCheckoutModal } from '@/components/VietQrCheckoutModal';
import {
  AddContextDeckModal,
  type NewDeckPayload,
} from '@/components/personal-vocab/AddContextDeckModal';
import { PersonalDeckStudyPane } from '@/components/personal-vocab/PersonalDeckStudyPane';
import {
  PersonalNotebookPrintModal,
  PersonalNotebookPrintSheet,
} from '@/components/personal-vocab/PersonalNotebookPrintView';
import { DEFAULT_HSK1_PRODUCT, HSK1_30_PRODUCT_SLUG } from '@/lib/digitalProducts';
import { formatPublicDisplayName } from '@/lib/contentFilter';
import {
  addPersonalItemToDeck,
  applyPersonalSrsRating,
  createPersonalDeckWithItems,
  DEFAULT_CONTEXTUAL_TEMPLATES,
  deletePersonalDeckInDb,
  deletePersonalItemInDb,
  isPersonalItemDue,
  loadContextualTemplates,
  loadPersonalNotebook,
  updatePersonalVocabItemInDb,
  writeLocalNotebook,
  type ContextualVocabTemplate,
  type PersonalSrsRating,
  type PersonalVocabDeck,
  type PersonalVocabItem,
} from '@/lib/personalVocabData';
import { getBrowserSupabaseClient } from '@/lib/supabase';

export function PersonalVocabStudio() {
  const { user, profile, loading: authLoading } = useAuth();
  const { settings } = useSiteSettings();
  const isAdmin = Boolean(user && isOfficialAdminEmail(user.email));

  const [hasVipAccess, setHasVipAccess] = useState(false);
  const [templates, setTemplates] = useState<ContextualVocabTemplate[]>(
    DEFAULT_CONTEXTUAL_TEMPLATES
  );
  const [decks, setDecks] = useState<PersonalVocabDeck[]>([]);
  const [items, setItems] = useState<PersonalVocabItem[]>([]);
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [loadingNotebook, setLoadingNotebook] = useState(true);

  const [beginnerSupport, setBeginnerSupport] = useState(true);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printDeckIds, setPrintDeckIds] = useState<string[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const hasFullVip = isAdmin || hasVipAccess;
  const studentName = user
    ? formatPublicDisplayName(profile?.full_name, user.email)
    : 'Khách dùng thử';

  // Verify VIP status via /api/payment/access (covers orders, code_redemptions, user_unlocked_packages)
  const checkVipAccess = useCallback(async () => {
    if (!user) {
      setHasVipAccess(false);
      return;
    }
    if (isAdmin) {
      setHasVipAccess(true);
      return;
    }
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) return;

      const res = await fetch(
        `/api/payment/access?productSlug=${encodeURIComponent(HSK1_30_PRODUCT_SLUG)}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.ok) {
        const payload = (await res.json()) as { ok?: boolean; owned?: boolean };
        setHasVipAccess(Boolean(payload.ok && payload.owned));
      }
    } catch {
      // Keep default free status on transient errors
    }
  }, [isAdmin, user]);

  useEffect(() => {
    void checkVipAccess();
  }, [checkVipAccess]);

  // Load templates from Supabase (with 54 built-in fallback)
  useEffect(() => {
    let active = true;
    void loadContextualTemplates().then((res) => {
      if (!active) return;
      setTemplates(res.templates);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load personal notebook decks & items
  useEffect(() => {
    if (authLoading) return;
    let active = true;
    setLoadingNotebook(true);
    void loadPersonalNotebook(user?.id).then((res) => {
      if (!active) return;
      setDecks(res.decks);
      setItems(res.items);
      setCloudSynced(res.cloudSynced);
      setActiveDeckId((prev) =>
        prev && res.decks.some((d) => d.id === prev) ? prev : res.decks[0]?.id ?? null
      );
      setPrintDeckIds(res.decks.map((d) => d.id));
      setLoadingNotebook(false);
    });
    return () => {
      active = false;
    };
  }, [authLoading, user?.id]);

  // Sync localStorage whenever decks/items update
  useEffect(() => {
    if (loadingNotebook) return;
    writeLocalNotebook(user?.id, decks, items);
  }, [decks, items, loadingNotebook, user?.id]);

  const itemsByDeck = useMemo(() => {
    const map = new Map<string, PersonalVocabItem[]>();
    for (const item of items) {
      const list = map.get(item.deck_id);
      if (list) list.push(item);
      else map.set(item.deck_id, [item]);
    }
    return map;
  }, [items]);

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === activeDeckId) ?? decks[0] ?? null,
    [activeDeckId, decks]
  );

  const activeDeckItems = useMemo(
    () => (activeDeck ? itemsByDeck.get(activeDeck.id) ?? [] : []),
    [activeDeck, itemsByDeck]
  );

  const dueTodayTotal = useMemo(
    () => items.filter((item) => isPersonalItemDue(item)).length,
    [items]
  );

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleCreateDeck = async (payload: NewDeckPayload) => {
    const created = await createPersonalDeckWithItems(
      user?.id,
      {
        title: payload.title,
        source_type: payload.source_type,
        context_slug: payload.context_slug,
        description: payload.description,
      },
      payload.items
    );

    setDecks((prev) => [created.deck, ...prev]);
    setItems((prev) => [...created.items, ...prev]);
    setActiveDeckId(created.deck.id);
    setPrintDeckIds((prev) => [...prev, created.deck.id]);
    showToast(
      `Đã tạo bộ "${created.deck.title}" (${created.items.length} từ)${
        created.cloudSaved ? ' và đồng bộ lên tài khoản.' : '.'
      }`
    );
  };

  const handleAddManualItem = async (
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
  ) => {
    const res = await addPersonalItemToDeck(user?.id, deckId, input);
    setItems((prev) => {
      const filtered = prev.filter(
        (x) => !(x.deck_id === deckId && x.hanzi === res.item.hanzi)
      );
      return [res.item, ...filtered];
    });
    showToast(`Đã thêm "${res.item.hanzi}" vào bộ đang học.`);
  };

  const handleUpdateItem = async (updated: PersonalVocabItem) => {
    setItems((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    await updatePersonalVocabItemInDb(user?.id, updated);
  };

  const handleRateItemSrs = async (itemId: string, rating: PersonalSrsRating) => {
    const target = items.find((x) => x.id === itemId);
    if (!target) return;
    const updated = applyPersonalSrsRating(target, rating);
    setItems((prev) => prev.map((x) => (x.id === itemId ? updated : x)));
    await updatePersonalVocabItemInDb(user?.id, updated);
  };

  const handleRecordDrillResult = async (itemId: string, isCorrect: boolean) => {
    const target = items.find((x) => x.id === itemId);
    if (!target) return;
    const updated = applyPersonalSrsRating(target, isCorrect ? 'good' : 'forgot');
    setItems((prev) => prev.map((x) => (x.id === itemId ? updated : x)));
    await updatePersonalVocabItemInDb(user?.id, updated);
  };

  const handleDeleteItem = async (itemId: string) => {
    setItems((prev) => prev.filter((x) => x.id !== itemId));
    await deletePersonalItemInDb(user?.id, itemId);
    showToast('Đã xóa từ khỏi bộ tài liệu.');
  };

  const handleDeleteDeck = async (deckId: string) => {
    const remainingDecks = decks.filter((d) => d.id !== deckId);
    setDecks(remainingDecks);
    setItems((prev) => prev.filter((x) => x.deck_id !== deckId));
    setPrintDeckIds((prev) => prev.filter((id) => id !== deckId));
    setActiveDeckId(remainingDecks[0]?.id ?? null);
    await deletePersonalDeckInDb(user?.id, deckId);
    showToast('Đã xóa bộ tài liệu cá nhân.');
  };

  const decksSelectedForPrint = useMemo(() => {
    const chosen = decks.filter((d) => printDeckIds.includes(d.id));
    return chosen.length > 0 ? chosen : decks;
  }, [decks, printDeckIds]);

  const handlePrintNow = () => {
    setPrintModalOpen(false);
    if (typeof window !== 'undefined') {
      setTimeout(() => {
        window.print();
      }, 120);
    }
  };

  return (
    <>
      <div className="no-print mx-auto max-w-6xl space-y-6 px-4 py-6 pb-28 sm:px-6 sm:py-8">
        {/* Top Back Link & Mode Switch */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/ghi-nho-hsk1"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Về Ghi nhớ sâu HSK 1</span>
            </Link>

            <Link
              href="/tai-khoan"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-muted)] hover:border-[#D4AF37] hover:text-[#0F294A] dark:hover:text-[#FAF8F5]"
            >
              <span>Trang Cá nhân</span>
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <QuickGuideButton guideSlug="so-tu-vung-ca-nhan" label="Hướng dẫn ?" />
            <button
              type="button"
              onClick={() => setBeginnerSupport((s) => !s)}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 text-xs font-bold transition-colors cursor-pointer ${
              beginnerSupport
                ? 'border-[#0D9488]/50 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4]'
                : 'border-[#D4AF37] bg-[#0F294A] text-[#FAF8F5]'
            }`}
          >
            {beginnerSupport ? (
              <>
                <Eye className="h-4 w-4" />
                <span>Hỗ trợ người mới: Hiện Pinyin &amp; Hán Việt</span>
              </>
            ) : (
              <>
                <EyeOff className="h-4 w-4 text-[#D4AF37]" />
                <span>Thử thách nhớ chữ: Đang ẩn Pinyin &amp; Nghĩa</span>
              </>
            )}
          </button>
          </div>
        </div>

        {/* Main Personalized Notebook Header */}
        <header className="rounded-2xl border border-[#D4AF37]/45 bg-[#0F294A] p-6 text-[#FAF8F5]">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                  <BookMarked className="h-4 w-4" />
                  <span>Sổ Tài Liệu Học Viên · Biến Tấu HSK 1+</span>
                </span>
                {user && (
                  <span className="rounded bg-[#FAF8F5]/10 px-2 py-0.5 text-[11px] font-medium text-[#FAF8F5]/85">
                    {cloudSynced ? 'Đồng bộ tài khoản cá nhân' : 'Lưu cục bộ an toàn'}
                  </span>
                )}
              </div>

              <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
                Sổ Ôn Từ Vựng Của {studentName}
              </h1>

              <p className="max-w-2xl text-xs leading-relaxed text-[#FAF8F5]/80 sm:text-sm">
                Giữ chắc nền tảng HSK 1 (3.0) rồi biến tấu sang đúng bối cảnh công việc và đời sống
                riêng của bạn — tự thêm từ, luyện phản xạ, chấm SRS và in PDF A4 mang theo.
              </p>

              {/* 3 Compact Metrics */}
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                <div className="rounded-lg border border-[#FAF8F5]/15 bg-[#FAF8F5]/10 px-3 py-1.5">
                  <span className="text-[#FAF8F5]/75">Bộ đang học: </span>
                  <span className="font-mono-tabular font-bold text-[#D4AF37]">
                    {decks.length}
                  </span>
                </div>
                <div className="rounded-lg border border-[#FAF8F5]/15 bg-[#FAF8F5]/10 px-3 py-1.5">
                  <span className="text-[#FAF8F5]/75">Tổng từ đã lưu: </span>
                  <span className="font-mono-tabular font-bold text-[#FAF8F5]">
                    {items.length}
                  </span>
                </div>
                <div className="rounded-lg border border-[#D4AF37]/45 bg-[#FAF8F5]/10 px-3 py-1.5">
                  <span className="text-[#FAF8F5]/75">Cần ôn hôm nay (SRS): </span>
                  <span className="font-mono-tabular font-bold text-[#D4AF37]">
                    {dueTodayTotal}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row lg:flex-col">
              <button
                type="button"
                onClick={() => setAddModalOpen(true)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[#E5C158] cursor-pointer sm:text-sm"
              >
                <FolderPlus className="h-4 w-4" />
                <span>+ Thêm bối cảnh mong muốn</span>
              </button>

              <button
                type="button"
                disabled={decks.length === 0}
                onClick={() => {
                  setPrintDeckIds(
                    activeDeck ? [activeDeck.id] : decks.map((d) => d.id)
                  );
                  setPrintModalOpen(true);
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#FAF8F5]/30 bg-[#FAF8F5]/10 px-5 text-xs font-bold text-[#FAF8F5] transition-colors hover:bg-[#FAF8F5]/20 disabled:opacity-45 cursor-pointer sm:text-sm"
              >
                <Printer className="h-4 w-4 text-[#D4AF37]" />
                <span>In / Xuất PDF tài liệu của tôi</span>
              </button>
            </div>
          </div>
        </header>

        {/* Guest Demo Invite Banner */}
        {!user && !authLoading && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/50 bg-[#FFFBEB] px-4 py-3 text-xs dark:bg-[#78350F]/20">
            <div className="space-y-0.5 text-[#92400E] dark:text-[#FCD34D]">
              <p className="font-bold">
                Bạn đang xem bản dùng thử (lưu tạm trên trình duyệt này).
              </p>
              <p>
                Đăng nhập tài khoản để lưu sổ tài liệu cá nhân lâu dài theo từng thiết bị và mở
                khóa tạo bối cảnh bằng Gemini AI.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 text-xs font-bold text-[#FAF8F5] cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Đăng nhập giữ sổ lâu dài</span>
            </button>
          </div>
        )}

        {toastMsg && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-[#0D9488]/50 bg-[#F0FDFA] px-4 py-2.5 text-xs font-semibold text-[#0F766E] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}

        {/* Main Workspace: Left Deck Selector + Right Active Deck Study Pane */}
        {loadingNotebook ? (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
            Đang tải sổ tài liệu cá nhân...
          </div>
        ) : decks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D4AF37]/60 bg-[var(--bg-surface)] p-10 text-center space-y-3">
            <Layers className="mx-auto h-10 w-10 text-[#D4AF37]" />
            <h2 className="font-display text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              Sổ ôn từ vựng của bạn chưa có bộ nào
            </h2>
            <p className="mx-auto max-w-md text-xs leading-relaxed text-[var(--text-muted)]">
              Hãy bấm &ldquo;+ Thêm bối cảnh mong muốn&rdquo; để nạp Bộ gốc HSK 1 (3.0), chọn 6 bối
              cảnh mẫu thực chiến hoặc nhờ Gemini AI tạo bộ từ theo nghề nghiệp riêng.
            </p>
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#D4AF37] px-5 text-xs font-bold text-[#0F294A] cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>+ Thêm bối cảnh đầu tiên</span>
            </button>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
            {/* Deck List Sidebar */}
            <aside className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Bộ tài liệu của tôi ({decks.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setAddModalOpen(true)}
                  className="text-xs font-bold text-[#0F294A] hover:underline dark:text-[#D4AF37] cursor-pointer"
                >
                  + Thêm bộ
                </button>
              </div>

              <div className="space-y-2">
                {decks.map((deck) => {
                  const deckItems = itemsByDeck.get(deck.id) ?? [];
                  const deckDue = deckItems.filter((x) => isPersonalItemDue(x)).length;
                  const isActive = activeDeck?.id === deck.id;

                  return (
                    <button
                      key={deck.id}
                      type="button"
                      onClick={() => setActiveDeckId(deck.id)}
                      className={`w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[#D4AF37] bg-[#0F294A] text-[#FAF8F5]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
                      }`}
                    >
                      <p className="font-display text-sm font-bold leading-snug">
                        {deck.title}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between text-[11px]">
                        <span className={isActive ? 'text-[#FAF8F5]/75' : 'text-[var(--text-muted)]'}>
                          {deckItems.length} từ
                        </span>
                        <span
                          className={`font-semibold ${
                            deckDue > 0
                              ? isActive
                                ? 'text-[#D4AF37]'
                                : 'text-[#D97706]'
                              : isActive
                              ? 'text-[#5EEAD4]'
                              : 'text-[#0D9488]'
                          }`}
                        >
                          {deckDue > 0 ? `${deckDue} cần ôn` : 'Đã ôn đủ'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Open Deck Study Pane */}
            {activeDeck && (
              <PersonalDeckStudyPane
                deck={activeDeck}
                items={activeDeckItems}
                beginnerSupport={beginnerSupport}
                onAddManualItem={handleAddManualItem}
                onUpdateItem={handleUpdateItem}
                onRateItemSrs={handleRateItemSrs}
                onRecordDrillResult={handleRecordDrillResult}
                onDeleteItem={handleDeleteItem}
                onDeleteDeck={handleDeleteDeck}
              />
            )}
          </div>
        )}

        {/* Modals */}
        <AddContextDeckModal
          open={addModalOpen}
          onClose={() => setAddModalOpen(false)}
          hasFullVip={hasFullVip}
          isSignedIn={Boolean(user)}
          templates={templates}
          onCreateDeck={handleCreateDeck}
          onRequireSignIn={() => {
            setAddModalOpen(false);
            setAuthModalOpen(true);
          }}
          onOpenCheckout={() => {
            setAddModalOpen(false);
            setCheckoutOpen(true);
          }}
        />

        <PersonalNotebookPrintModal
          open={printModalOpen}
          onClose={() => setPrintModalOpen(false)}
          decks={decks}
          selectedDeckIds={printDeckIds}
          onToggleDeckId={(deckId) =>
            setPrintDeckIds((prev) =>
              prev.includes(deckId)
                ? prev.filter((id) => id !== deckId)
                : [...prev, deckId]
            )
          }
          onSelectAll={() => setPrintDeckIds(decks.map((d) => d.id))}
          onPrintNow={handlePrintNow}
        />

        <QuickSignInModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          title="Đăng nhập lưu sổ tài liệu cá nhân"
          subtitle="Đồng bộ sổ Biến tấu HSK 1+ và lịch SRS trên mọi thiết bị"
          description="Đăng nhập để giữ lâu dài các bộ từ vựng cá nhân hóa theo bối cảnh nghề nghiệp, ghi chú riêng và dùng Gemini AI biên soạn bộ từ mới."
        />

        <VietQrCheckoutModal
          open={checkoutOpen}
          onClose={() => setCheckoutOpen(false)}
          product={DEFAULT_HSK1_PRODUCT}
          onPaidSuccess={() => {
            setCheckoutOpen(false);
            void checkVipAccess();
          }}
        />
      </div>

      {/* Print-Only Clean A4 Sheet */}
      <PersonalNotebookPrintSheet
        brandName={settings.site_name || 'Hán Ngữ Studio'}
        studentName={studentName}
        decks={decksSelectedForPrint}
        itemsByDeck={itemsByDeck}
      />
    </>
  );
}
