'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Check,
  Copy,
  Lock,
  LogIn,
  MessageCircle,
  Pin,
  PinOff,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { QuickLoginModal } from '@/components/QuickLoginModal';
import {
  formatPublicDisplayName,
  validateContentSecurity,
} from '@/lib/contentFilter';
import { getBrowserSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { trackClickEvent } from '@/lib/tracking';
import { normalizeChatMessage, type ChatMessage } from '@/lib/types';

export const CHAT_DISPLAY_NAME_KEY = 'hanngu_chat_display_name_v1';
const MAX_CHAT_MESSAGE_LENGTH = 500;
const CHAT_COOLDOWN_MS = 3000;
const CHAT_DUPLICATE_WINDOW_MS = 15000;

const CHAT_SETUP_SQL = `CREATE TABLE IF NOT EXISTS public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  sender_name text NOT NULL,
  message text NOT NULL,
  is_admin boolean NOT NULL DEFAULT false,
  is_pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS user_id uuid;

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read chat messages"
  ON public.chat_messages FOR SELECT USING (true);

CREATE POLICY "Authenticated users can send chat messages"
  ON public.chat_messages FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND length(trim(message)) > 0
    AND length(trim(message)) <= 500
  );

CREATE POLICY "Owners can delete own chat messages"
  ON public.chat_messages FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Admins can pin or delete chat messages"
  ON public.chat_messages FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;`;

function formatMsgTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function RealtimeChatWidget() {
  const pathname = usePathname();
  const isQuizScreen = Boolean(
    pathname &&
      (pathname.startsWith('/luyen-tap') ||
        pathname.startsWith('/ghi-nho-hsk1') ||
        pathname.startsWith('/thi-thu'))
  );
  const { user, profile } = useAuth();
  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );

  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [missingTable, setMissingTable] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const [draftMsg, setDraftMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const isOpenRef = useRef(isOpen);
  const lastSentAtRef = useRef<number>(0);
  const lastSentMsgRef = useRef<string>('');

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setTimeout(() => {
      setCooldownSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownSeconds]);

  useEffect(() => {
    isOpenRef.current = isOpen;
    if (isOpen) {
      setUnreadCount(0);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    let active = true;
    const loadMessages = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('chat_messages')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(60);

        if (!active) return;

        if (error) {
          const msg = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
          if (
            error.code === '42P01' ||
            error.code === 'PGRST205' ||
            msg.includes('chat_messages')
          ) {
            setMissingTable(true);
          }
          return;
        }

        setMissingTable(false);
        const parsed = (data ?? [])
          .map((row) => normalizeChatMessage(row as Record<string, unknown>))
          .filter((item): item is ChatMessage => item !== null)
          .reverse();
        setMessages(parsed);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadMessages();

    const channel = supabase
      .channel('hanngu-realtime-chat')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chat_messages' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const incoming = normalizeChatMessage(
              (payload.new ?? {}) as Record<string, unknown>
            );
            if (!incoming) return;
            setMessages((prev) => {
              if (prev.some((m) => m.id === incoming.id)) return prev;
              return [...prev, incoming];
            });
            if (!isOpenRef.current) {
              setUnreadCount((c) => c + 1);
            }
          } else if (payload.eventType === 'UPDATE') {
            const updated = normalizeChatMessage(
              (payload.new ?? {}) as Record<string, unknown>
            );
            if (!updated) return;
            setMessages((prev) =>
              prev.map((m) => (m.id === updated.id ? updated : m))
            );
          } else if (payload.eventType === 'DELETE') {
            const oldId = String((payload.old as Record<string, unknown>)?.id ?? '');
            if (!oldId) return;
            setMessages((prev) => prev.filter((m) => m.id !== oldId));
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, isOpen]);

  const publicDisplayName = user
    ? formatPublicDisplayName(profile?.full_name, user.email)
    : '';

  const draftCheck = validateContentSecurity(draftMsg, { allowEmpty: true });
  const draftOverLimit = draftMsg.trim().length > MAX_CHAT_MESSAGE_LENGTH;
  const draftHasViolation = Boolean(draftMsg.trim()) && (!draftCheck.ok || draftOverLimit);
  const canSubmit =
    Boolean(user) &&
    Boolean(draftMsg.trim()) &&
    draftCheck.ok &&
    !draftOverLimit &&
    !sending &&
    cooldownSeconds === 0;

  const handleToggleChat = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen) {
      trackClickEvent({
        eventType: 'chat',
        itemKey: 'chat_button_discussion',
        itemLabel: 'Nút Thảo luận trực tiếp',
      });
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText(null);
    if (!user) {
      setLoginModalOpen(true);
      return;
    }

    const trimmedMsg = draftMsg.trim();
    if (!trimmedMsg) return;

    const now = Date.now();
    const sinceLast = now - lastSentAtRef.current;
    if (sinceLast < CHAT_COOLDOWN_MS) {
      const waitSec = Math.max(1, Math.ceil((CHAT_COOLDOWN_MS - sinceLast) / 1000));
      setCooldownSeconds(waitSec);
      setErrorText(`Bạn gửi quá nhanh, vui lòng đợi ${waitSec} giây rồi gửi tiếp.`);
      return;
    }

    if (
      !isAdmin &&
      lastSentMsgRef.current === trimmedMsg.toLowerCase() &&
      sinceLast < CHAT_DUPLICATE_WINDOW_MS
    ) {
      setErrorText('Vui lòng không gửi lặp lại cùng một nội dung liên tiếp.');
      return;
    }

    if (trimmedMsg.length > MAX_CHAT_MESSAGE_LENGTH) {
      setErrorText(`Tin nhắn tối đa ${MAX_CHAT_MESSAGE_LENGTH} ký tự.`);
      return;
    }

    const secCheck = validateContentSecurity(trimmedMsg, { fieldLabel: 'nội dung tin nhắn' });
    if (!secCheck.ok) {
      setErrorText(secCheck.reason || 'Tin nhắn chứa từ ngữ không phù hợp.');
      return;
    }

    const effectiveName = isAdmin
      ? formatPublicDisplayName(profile?.full_name || 'Quản trị viên', user.email)
      : publicDisplayName || 'Học viên';

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setSending(true);
    try {
      const baseRow: {
        sender_name: string;
        message: string;
        is_admin: boolean;
        is_pinned: boolean;
        user_id?: string;
      } = {
        sender_name: effectiveName,
        message: trimmedMsg,
        is_admin: isAdmin,
        is_pinned: false,
      };
      let { data, error } = await supabase
        .from('chat_messages')
        .insert(user.id ? { ...baseRow, user_id: user.id } : baseRow)
        .select('*')
        .single();

      if (
        error &&
        user.id &&
        (error.code === '42703' ||
          error.code === 'PGRST204' ||
          (error.message ?? '').toLowerCase().includes('user_id'))
      ) {
        const retry = await supabase
          .from('chat_messages')
          .insert(baseRow)
          .select('*')
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error) {
        setErrorText(error.message);
        return;
      }

      if (data) {
        const created = normalizeChatMessage(data as Record<string, unknown>);
        if (created) {
          setMessages((prev) =>
            prev.some((m) => m.id === created.id) ? prev : [...prev, created]
          );
        }
      }
      lastSentAtRef.current = Date.now();
      lastSentMsgRef.current = trimmedMsg.toLowerCase();
      if (!isAdmin) {
        setCooldownSeconds(Math.ceil(CHAT_COOLDOWN_MS / 1000));
      }
      setDraftMsg('');
    } finally {
      setSending(false);
    }
  };

  const handleTogglePin = async (msg: ChatMessage) => {
    if (!isAdmin) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    const nextPinned = !msg.is_pinned;
    const { error } = await supabase
      .from('chat_messages')
      .update({ is_pinned: nextPinned })
      .eq('id', msg.id);

    if (!error) {
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, is_pinned: nextPinned } : m))
      );
    }
  };

  const handleDeleteMessage = async (msg: ChatMessage) => {
    const isOwner = Boolean(user?.id && msg.user_id && msg.user_id === user.id);
    if (!isAdmin && !isOwner) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    const { error } = await supabase.from('chat_messages').delete().eq('id', msg.id);
    if (!error) {
      setMessages((prev) => prev.filter((m) => m.id !== msg.id));
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(CHAT_SETUP_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const pinnedMessages = messages.filter((m) => m.is_pinned);

  if (!mounted) return null;

  return createPortal(
    <>
      {/* Hard-locked Bottom-Right Floating Button (#0F294A Navy, White Icon/Text, #D4AF37 Gold Border) */}
      <button
        id="hanngu-chat-fab"
        type="button"
        data-track-skip="true"
        onClick={handleToggleChat}
        aria-label={isOpen ? 'Thu gọn khung chat thảo luận' : 'Mở khung chat thảo luận trực tiếp'}
        aria-expanded={isOpen}
        style={{
          top: 'auto',
          left: 'auto',
        }}
        className={`fixed right-4 z-[9999] inline-flex min-h-[40px] sm:min-h-[44px] items-center gap-1.5 sm:gap-2 rounded-full border border-[#D4AF37] bg-[#0F294A] px-3.5 py-2 sm:px-4 sm:py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xl transition-all hover:scale-[1.03] cursor-pointer ${
          isQuizScreen
            ? 'bottom-[calc(108px+env(safe-area-inset-bottom))] lg:right-5 lg:bottom-6'
            : 'bottom-[calc(78px+env(safe-area-inset-bottom))] lg:right-5 lg:bottom-5'
        }`}
      >
        <MessageCircle className="h-4 w-4 shrink-0 text-white" />
        <span className="whitespace-nowrap">Thảo luận</span>
        {unreadCount > 0 && !isOpen && (
          <span className="font-mono-tabular inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#D4AF37] px-1 text-[11px] font-bold text-[#0F294A]">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Hard-locked Realtime Chat Drawer directly above Floating Button */}
      {isOpen && (
        <aside
          aria-label="Khung chat thảo luận trực tiếp"
          style={{ top: 'auto', left: 'auto' }}
          className={`fixed right-4 z-[9999] flex max-h-[66dvh] w-[calc(100vw-32px)] flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl sm:w-[390px] ${
            isQuizScreen
              ? 'bottom-[calc(158px+env(safe-area-inset-bottom))] lg:right-5 lg:bottom-20'
              : 'bottom-[calc(132px+env(safe-area-inset-bottom))] lg:right-5 lg:bottom-20'
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[#0F294A] px-4 py-3 text-white">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <MessageCircle className="h-4 w-4 text-[#D4AF37] shrink-0" />
                <h2 className="font-display text-sm font-bold text-white truncate">
                  Thảo luận trực tiếp
                </h2>
              </div>
              <p className="text-[11px] text-white/75">
                Kết nối học viên HSK theo thời gian thực
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Thu gọn khung chat"
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20 shrink-0 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Pinned Messages Banner */}
          {pinnedMessages.length > 0 && (
            <div className="border-b border-[var(--border-hairline)] bg-[#FFFBEB]/80 px-3.5 py-2 text-xs dark:bg-[#78350F]/20">
              {pinnedMessages.map((pm) => {
                const safePinnedSender = formatPublicDisplayName(pm.sender_name);
                return (
                  <div key={`pin-${pm.id}`} className="flex items-start justify-between gap-2 py-0.5">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent-seal)]">
                        <Pin className="h-3 w-3" />
                        <span>Ghim · {safePinnedSender}:</span>
                      </span>{' '}
                      <span className="text-[var(--text-ink)]">{pm.message}</span>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => void handleTogglePin(pm)}
                        title="Bỏ ghim"
                        className="min-h-[36px] px-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--accent-seal)] shrink-0 cursor-pointer"
                      >
                        Bỏ ghim
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Messages List */}
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5 text-sm">
            {missingTable ? (
              <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-muted)]">
                <p className="font-semibold text-[var(--text-ink)]">
                  Chưa khởi tạo bảng <code className="font-mono">chat_messages</code> trên Supabase.
                </p>
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleCopySql()}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-ink)] cursor-pointer"
                    >
                      {copiedSql ? (
                        <Check className="h-3 w-3 text-[var(--accent-jade)]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>{copiedSql ? 'Đã chép SQL' : 'Sao chép SQL tạo bảng'}</span>
                    </button>
                    <pre className="max-h-36 overflow-auto rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 font-mono text-[10px]">
                      {CHAT_SETUP_SQL}
                    </pre>
                  </>
                )}
              </div>
            ) : loading && messages.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                Đang tải cuộc trò chuyện...
              </p>
            ) : messages.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                Chưa có tin nhắn nào. Hãy gửi lời chào đầu tiên!
              </p>
            ) : (
              messages.map((msg) => {
                const safeSender = formatPublicDisplayName(msg.sender_name);
                return (
                  <div
                    key={msg.id}
                    className={`rounded-xl border p-2.5 ${
                      msg.is_admin
                        ? 'border-[#D4AF37]/60 bg-[var(--bg-canvas)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[var(--text-ink)]">
                          {safeSender}
                        </span>
                        {msg.is_admin && (
                          <span className="inline-flex items-center gap-1 rounded border border-[#D4AF37]/50 bg-[#0F294A] px-1.5 py-0.5 text-[10px] font-bold text-white">
                            <ShieldCheck className="h-3 w-3 text-[#D4AF37]" />
                            <span>Quản trị viên</span>
                          </span>
                        )}
                        <span className="font-mono-tabular text-[var(--text-muted)]">
                          · {formatMsgTime(msg.created_at)}
                        </span>
                      </div>

                      {(isAdmin ||
                        (Boolean(user?.id) && Boolean(msg.user_id) && msg.user_id === user?.id)) && (
                        <div className="flex items-center gap-1">
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => void handleTogglePin(msg)}
                              title={msg.is_pinned ? 'Bỏ ghim tin nhắn' : 'Ghim tin nhắn'}
                              aria-label={msg.is_pinned ? 'Bỏ ghim tin nhắn' : 'Ghim tin nhắn'}
                              className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-seal)] cursor-pointer"
                            >
                              {msg.is_pinned ? (
                                <PinOff className="h-3.5 w-3.5" />
                              ) : (
                                <Pin className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleDeleteMessage(msg)}
                            title="Xóa tin nhắn"
                            aria-label="Xóa tin nhắn"
                            className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[#FEF2F2] hover:text-[#B91C1C] dark:hover:bg-[#991B1B]/20 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-[var(--text-ink)]">
                      {msg.message}
                    </p>
                  </div>
                );
              })
            )}
            <div ref={listEndRef} />
          </div>

          {/* Footer: Strict Login Gate vs Authenticated Composer */}
          {!missingTable && (
            <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
              {!user ? (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 text-center space-y-2.5">
                  <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[var(--text-ink)]">
                    <Lock className="h-3.5 w-3.5 text-[var(--accent-seal)] shrink-0" />
                    <span>Vui lòng đăng nhập bằng Gmail để tham gia thảo luận</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setLoginModalOpen(true)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0A1D36] cursor-pointer"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      <span>Mở cửa sổ Đăng nhập</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <span>Chat với tên:</span>
                      <strong className="font-semibold text-[var(--text-ink)]">
                        {publicDisplayName}
                      </strong>
                      {isAdmin && (
                        <span className="inline-flex items-center gap-0.5 font-bold text-[#0F294A] dark:text-[#D4AF37]">
                          <ShieldCheck className="h-3 w-3" />
                          Quản trị viên
                        </span>
                      )}
                    </span>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono-tabular ${
                          draftOverLimit
                            ? 'font-bold text-[#B45309] dark:text-[#FBBF24]'
                            : ''
                        }`}
                      >
                        {draftMsg.length}/{MAX_CHAT_MESSAGE_LENGTH}
                      </span>
                      <Link
                        href="/tai-khoan"
                        className="font-semibold text-[var(--accent-seal)] hover:underline"
                      >
                        Đổi tên
                      </Link>
                    </div>
                  </div>

                  <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={draftMsg}
                      onChange={(e) => {
                        setDraftMsg(e.target.value);
                        setErrorText(null);
                      }}
                      maxLength={MAX_CHAT_MESSAGE_LENGTH}
                      placeholder="Nhập câu hỏi hoặc lời chào..."
                      aria-label="Nội dung tin nhắn chat"
                      aria-invalid={draftHasViolation}
                      className={`min-h-[44px] flex-1 rounded-xl border bg-[var(--bg-surface)] px-3 text-base text-[var(--text-ink)] ${
                        draftHasViolation
                          ? 'border-[#B45309] dark:border-[#FBBF24]'
                          : 'border-[var(--border-hairline)]'
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={!canSubmit}
                      aria-label={
                        cooldownSeconds > 0
                          ? `Đợi ${cooldownSeconds} giây trước khi gửi tiếp`
                          : 'Gửi tin nhắn'
                      }
                      title={
                        cooldownSeconds > 0
                          ? `Chống spam: vui lòng đợi ${cooldownSeconds} giây`
                          : 'Gửi tin nhắn'
                      }
                      className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-[#D4AF37] bg-[#0F294A] text-white transition-colors hover:bg-[#0A1D36] disabled:cursor-not-allowed disabled:opacity-45 shrink-0 cursor-pointer"
                    >
                      {cooldownSeconds > 0 ? (
                        <span className="font-mono-tabular text-xs font-bold">
                          {cooldownSeconds}s
                        </span>
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                    </button>
                  </form>

                  {draftHasViolation && (
                    <p
                      role="alert"
                      className="text-[11px] font-medium text-[#B45309] dark:text-[#FBBF24]"
                    >
                      {draftOverLimit
                        ? `Tin nhắn vượt quá ${MAX_CHAT_MESSAGE_LENGTH} ký tự.`
                        : draftCheck.reason}
                    </p>
                  )}

                  {errorText && (
                    <p className="text-[11px] font-medium text-[#B45309] dark:text-[#FBBF24]">
                      {errorText}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </aside>
      )}

      <QuickLoginModal open={loginModalOpen} onClose={() => setLoginModalOpen(false)} />
    </>,
    document.body
  );
}
