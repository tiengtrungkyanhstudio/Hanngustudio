'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
import { useAuth } from '@/components/AuthProvider';
import { QuickSignInModal } from '@/components/QuickSignInModal';
import { ProfileModal } from '@/components/ProfileModal';
import { getBrowserSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { normalizeChatMessage, type ChatMessage } from '@/lib/types';
import {
  checkProhibitedContent,
  getPublicDisplayName,
  isAdminUser,
  sanitizePublicAuthorName,
} from '@/lib/validation';

export const CHAT_DISPLAY_NAME_KEY = 'hanngu_chat_display_name_v1';
const MAX_CHAT_LENGTH = 500;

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
  WITH CHECK (auth.uid() IS NOT NULL AND length(trim(message)) > 0 AND length(trim(message)) <= 500);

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
  const { user, profile } = useAuth();
  const isAdmin = isAdminUser(profile, user);

  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [quickSignInOpen, setQuickSignInOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [missingTable, setMissingTable] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const [draftMsg, setDraftMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  const messagesBoxRef = useRef<HTMLDivElement | null>(null);
  const isOpenRef = useRef(isOpen);

  const publicName = user ? getPublicDisplayName(profile, user) : '';

  useEffect(() => {
    setMounted(true);
  }, []);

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
    if (isOpen && messagesBoxRef.current) {
      messagesBoxRef.current.scrollTop = messagesBoxRef.current.scrollHeight;
    }
  }, [messages.length, isOpen]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText(null);

    if (!user) {
      setQuickSignInOpen(true);
      return;
    }

    const trimmedMsg = draftMsg.trim();
    if (!trimmedMsg) return;

    if (trimmedMsg.length > MAX_CHAT_LENGTH) {
      setErrorText(`Tin nhắn không được vượt quá ${MAX_CHAT_LENGTH} ký tự.`);
      return;
    }

    const moderation = checkProhibitedContent(trimmedMsg);
    if (!moderation.ok) {
      setErrorText(
        moderation.reason ||
          'Tin nhắn chứa ngôn từ không phù hợp và đã bị chặn.'
      );
      return;
    }

    const effectiveName = isAdmin
      ? profile?.full_name?.trim() || 'Quản trị viên'
      : getPublicDisplayName(profile, user);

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
        .insert(user?.id ? { ...baseRow, user_id: user.id } : baseRow)
        .select('*')
        .single();

      if (
        error &&
        user?.id &&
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

  const widgetContent = (
    <>
      {/* Fixed Floating Toggle Button (Bottom-Right, Outermost Layer document.body, zIndex 9999) */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="hanngu-realtime-chat-panel"
        aria-label={isOpen ? 'Đóng khung chat thảo luận trực tiếp' : 'Mở khung chat thảo luận trực tiếp'}
        style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          top: 'auto',
          left: 'auto',
          zIndex: 9999,
          backgroundColor: '#0F294A',
          color: '#FFFFFF',
          borderColor: '#D4AF37',
        }}
        className="fixed bottom-6 right-6 top-auto left-auto z-[9999] inline-flex h-12 items-center gap-2 rounded-full border border-[#D4AF37] bg-[#0F294A] px-4 text-sm font-semibold text-white shadow-xl transition-transform hover:scale-[1.03] hover:bg-[#1E3A8A] active:scale-[0.98] touch-manipulation cursor-pointer select-none"
      >
        {isOpen ? (
          <X className="h-4 w-4 text-white shrink-0" />
        ) : (
          <MessageCircle className="h-4 w-4 text-white shrink-0" />
        )}
        <span className="text-white">{isOpen ? 'Đóng' : 'Thảo luận'}</span>
        {!isOpen && unreadCount > 0 && (
          <span className="font-mono-tabular inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#D4AF37] px-1 text-[10px] font-bold text-[#0F294A]">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Expanded Realtime Chat Window (Outermost Layer fixed bottom-20 right-4/right-6 z-[9999], no overflow-hidden) */}
      {isOpen && (
        <aside
          id="hanngu-realtime-chat-panel"
          role="dialog"
          aria-label="Khung chat thảo luận trực tiếp"
          style={{
            position: 'fixed',
            bottom: '80px',
            top: 'auto',
            left: 'auto',
            zIndex: 9999,
          }}
          className="fixed bottom-20 right-4 top-auto left-auto z-[9999] flex w-[calc(100vw-32px)] max-h-[min(520px,calc(100dvh-6.5rem))] flex-col rounded-2xl border border-[#D4AF37] bg-[var(--bg-surface)] shadow-2xl sm:right-6 sm:w-[390px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 rounded-t-2xl border-b border-[#D4AF37]/40 bg-[#0F294A] px-4 py-3 text-white">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <MessageCircle className="h-4 w-4 text-[#D4AF37] shrink-0" />
                <h2 className="font-display text-sm font-bold text-white truncate">
                  Thảo luận trực tiếp
                </h2>
              </div>
              <p className="text-[11px] text-slate-200/90">
                Kết nối học viên HSK theo thời gian thực
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Thu gọn khung chat"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/25 bg-white/10 text-white hover:bg-white/20 shrink-0 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Pinned Messages Banner */}
          {pinnedMessages.length > 0 && (
            <div className="border-b border-[#D4AF37]/35 bg-[#FAF8F5] px-3.5 py-2 text-xs dark:bg-[#0F294A]/40">
              {pinnedMessages.map((pm) => (
                <div key={`pin-${pm.id}`} className="flex items-start justify-between gap-2 py-0.5">
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#B45309] dark:text-[#D4AF37]">
                      <Pin className="h-3 w-3" />
                      <span>Ghim · {sanitizePublicAuthorName(pm.sender_name)}:</span>
                    </span>{' '}
                    <span className="text-[var(--text-ink)]">{pm.message}</span>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => void handleTogglePin(pm)}
                      title="Bỏ ghim"
                      className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[#0F294A] dark:hover:text-[#D4AF37] shrink-0 cursor-pointer"
                    >
                      Bỏ ghim
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Messages List */}
          <div
            ref={messagesBoxRef}
            className="min-h-[96px] flex-1 space-y-2.5 overflow-y-auto p-3.5 text-sm"
          >
            {missingTable ? (
              <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-muted)]">
                <p className="font-semibold text-[var(--text-ink)]">
                  {isAdmin
                    ? 'Chưa khởi tạo bảng chat_messages trên Supabase.'
                    : 'Phòng thảo luận đang sẵn sàng kết nối. Hãy đăng nhập bằng Gmail để tham gia.'}
                </p>
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleCopySql()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-ink)] cursor-pointer"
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
                const safeSender = sanitizePublicAuthorName(msg.sender_name);
                return (
                  <div
                    key={msg.id}
                    className={`rounded-xl border p-2.5 ${
                      msg.is_admin
                        ? 'border-[#D4AF37]/55 bg-[#FAF8F5] dark:bg-[#0F294A]/35'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[var(--text-ink)]">
                          {safeSender}
                        </span>
                        {msg.is_admin && (
                          <span className="inline-flex items-center gap-1 rounded border border-[#D4AF37]/60 bg-[#0F294A] px-1.5 py-0.5 text-[10px] font-semibold text-[#D4AF37]">
                            <ShieldCheck className="h-3 w-3" />
                            <span>Quản trị viên</span>
                          </span>
                        )}
                        <span className="font-mono-tabular text-[var(--text-muted)]">
                          · {formatMsgTime(msg.created_at)}
                        </span>
                      </div>

                      {(isAdmin ||
                        (Boolean(user?.id) &&
                          Boolean(msg.user_id) &&
                          msg.user_id === user?.id)) && (
                        <div className="flex items-center gap-1">
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => void handleTogglePin(msg)}
                              title={msg.is_pinned ? 'Bỏ ghim tin nhắn' : 'Ghim tin nhắn'}
                              aria-label={msg.is_pinned ? 'Bỏ ghim tin nhắn' : 'Ghim tin nhắn'}
                              className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[#B45309] dark:hover:text-[#D4AF37] cursor-pointer"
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
                            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 cursor-pointer"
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
          </div>

          {/* Footer: Locked if guest, Composer (max 500 chars + filter) if authenticated */}
          {(!user || !missingTable) && (
            <div className="space-y-2 rounded-b-2xl border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
              {!user ? (
                <div className="space-y-2.5 rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-3 text-center">
                  <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--text-ink)]">
                    <Lock className="h-3.5 w-3.5 text-[#B45309] dark:text-[#D4AF37] shrink-0" />
                    <span>Vui lòng đăng nhập bằng Gmail để tham gia thảo luận</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQuickSignInOpen(true)}
                    style={{
                      backgroundColor: '#0F294A',
                      color: '#FFFFFF',
                      borderColor: '#D4AF37',
                    }}
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E3A8A] cursor-pointer"
                  >
                    <LogIn className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Đăng nhập bằng Gmail</span>
                  </button>
                </div>
              ) : (
                <>
                  {errorText && (
                    <p
                      role="alert"
                      className="rounded-lg border border-rose-500/35 bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                    >
                      {errorText}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                    <span className="truncate">
                      Đang chat với tên:{' '}
                      <strong className="font-semibold text-[var(--text-ink)]">
                        {publicName}
                      </strong>
                      {isAdmin && (
                        <span className="ml-1 font-semibold text-[#B45309] dark:text-[#D4AF37]">
                          (Quản trị viên)
                        </span>
                      )}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-tabular">
                        {draftMsg.length}/{MAX_CHAT_LENGTH}
                      </span>
                      <button
                        type="button"
                        onClick={() => setProfileModalOpen(true)}
                        className="font-semibold text-[#0F294A] hover:underline dark:text-[#D4AF37] cursor-pointer"
                      >
                        Đổi tên
                      </button>
                    </div>
                  </div>

                  <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={draftMsg}
                      onChange={(e) => {
                        setDraftMsg(e.target.value);
                        if (errorText) setErrorText(null);
                      }}
                      maxLength={MAX_CHAT_LENGTH}
                      placeholder="Nhập câu hỏi hoặc lời chào (tối đa 500 ký tự)..."
                      aria-label="Nội dung tin nhắn chat"
                      className="min-h-[42px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-ink)]"
                    />
                    <button
                      type="submit"
                      disabled={sending || !draftMsg.trim()}
                      aria-label="Gửi tin nhắn"
                      style={{
                        backgroundColor: '#0F294A',
                        color: '#FFFFFF',
                        borderColor: '#D4AF37',
                      }}
                      className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-[#D4AF37] bg-[#0F294A] text-white transition-colors hover:bg-[#1E3A8A] disabled:opacity-40 shrink-0 cursor-pointer"
                    >
                      <Send className="h-4 w-4 text-[#D4AF37]" />
                    </button>
                  </form>
                </>
              )}
            </div>
          )}
        </aside>
      )}

      <QuickSignInModal
        open={quickSignInOpen}
        onClose={() => setQuickSignInOpen(false)}
      />
      <ProfileModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
      />
    </>
  );

  if (!mounted || typeof document === 'undefined') {
    return null;
  }

  return createPortal(widgetContent, document.body);
}
