'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  MessageCircle,
  Pin,
  PinOff,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { getBrowserSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { normalizeChatMessage, type ChatMessage } from '@/lib/types';

export const CHAT_DISPLAY_NAME_KEY = 'hanngu_chat_display_name_v1';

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

CREATE POLICY "Anyone can send chat messages"
  ON public.chat_messages FOR INSERT WITH CHECK (length(trim(message)) > 0);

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
  const isAdmin = profile?.role === 'admin';

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [missingTable, setMissingTable] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const [displayName, setDisplayName] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [draftMsg, setDraftMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const isOpenRef = useRef(isOpen);

  useEffect(() => {
    isOpenRef.current = isOpen;
    if (isOpen) {
      setUnreadCount(0);
    }
  }, [isOpen]);

  useEffect(() => {
    if (user) {
      const authName =
        profile?.full_name?.trim() ||
        user.email?.split('@')[0]?.trim() ||
        user.phone ||
        'Học viên';
      setDisplayName(authName);
      setEditingName(false);
      return;
    }
    try {
      const saved = window.localStorage.getItem(CHAT_DISPLAY_NAME_KEY);
      if (saved && saved.trim()) {
        setDisplayName(saved.trim());
      } else {
        setDisplayName('');
      }
    } catch {
      // Ignore storage errors
    }
  }, [user, profile?.full_name]);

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

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    setDisplayName(trimmed);
    setEditingName(false);
    try {
      window.localStorage.setItem(CHAT_DISPLAY_NAME_KEY, trimmed);
    } catch {
      // Ignore storage errors
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText(null);
    const trimmedMsg = draftMsg.trim();
    if (!trimmedMsg) return;

    const effectiveName = isAdmin
      ? displayName || profile?.full_name || 'Quản trị viên'
      : displayName.trim();

    if (!effectiveName) {
      setEditingName(true);
      setErrorText('Vui lòng nhập tên hiển thị trước khi gửi tin nhắn.');
      return;
    }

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

  return (
    <>
      {/* Collapsed Compact Bubble (Bottom-Left so it never obscures bottom-right exercise action buttons) */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Mở khung chat thảo luận trực tiếp"
          className="fixed bottom-3 left-3 z-40 inline-flex h-11 items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--accent-seal)] px-3.5 text-xs font-semibold text-white shadow-lg transition-transform hover:scale-[1.03] hover:bg-[var(--accent-seal-hover)] sm:bottom-5 sm:left-5 sm:h-12 sm:px-4 cursor-pointer"
        >
          <MessageCircle className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">Thảo luận</span>
          {unreadCount > 0 && (
            <span className="font-mono-tabular inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-[var(--accent-seal)]">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      )}

      {/* Expanded Realtime Chat Drawer */}
      {isOpen && (
        <aside
          aria-label="Khung chat thảo luận trực tiếp"
          className="fixed bottom-3 left-3 right-3 z-50 flex max-h-[76dvh] flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl sm:bottom-5 sm:left-5 sm:right-auto sm:w-[390px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <MessageCircle className="h-4 w-4 text-[var(--accent-seal)] shrink-0" />
                <h2 className="font-display text-sm font-bold text-[var(--text-ink)] truncate">
                  Thảo luận trực tiếp
                </h2>
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                Kết nối học viên HSK theo thời gian thực
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Thu gọn khung chat"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-ink)] shrink-0 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Pinned Messages Banner */}
          {pinnedMessages.length > 0 && (
            <div className="border-b border-[var(--border-hairline)] bg-[#FEF2F2]/70 px-3.5 py-2 text-xs dark:bg-[#991B1B]/15">
              {pinnedMessages.map((pm) => (
                <div key={`pin-${pm.id}`} className="flex items-start justify-between gap-2 py-0.5">
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent-seal)]">
                      <Pin className="h-3 w-3" />
                      <span>Ghim · {pm.sender_name}:</span>
                    </span>{' '}
                    <span className="text-[var(--text-ink)]">{pm.message}</span>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => void handleTogglePin(pm)}
                      title="Bỏ ghim"
                      className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--accent-seal)] shrink-0 cursor-pointer"
                    >
                      Bỏ ghim
                    </button>
                  )}
                </div>
              ))}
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
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl border p-2.5 ${
                    msg.is_admin
                      ? 'border-[var(--accent-seal)]/35 bg-[var(--bg-canvas)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-[var(--text-ink)]">
                        {msg.sender_name}
                      </span>
                      {msg.is_admin && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent-seal)]">
                          <ShieldCheck className="h-3 w-3" />
                          <span>Quản trị viên</span>
                        </span>
                      )}
                      <span className="font-mono-tabular text-[var(--text-muted)]">
                        · {formatMsgTime(msg.created_at)}
                      </span>
                    </div>

                    {(isAdmin || (Boolean(user?.id) && Boolean(msg.user_id) && msg.user_id === user?.id)) && (
                      <div className="flex items-center gap-1">
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => void handleTogglePin(msg)}
                            title={msg.is_pinned ? 'Bỏ ghim tin nhắn' : 'Ghim tin nhắn'}
                            aria-label={msg.is_pinned ? 'Bỏ ghim tin nhắn' : 'Ghim tin nhắn'}
                            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-seal)] cursor-pointer"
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
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[#FEF2F2] hover:text-[#B91C1C] dark:hover:bg-[#991B1B]/20 cursor-pointer"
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
              ))
            )}
            <div ref={listEndRef} />
          </div>

          {/* Footer: Display Name + Message Composer */}
          {!missingTable && (
            <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 space-y-2">
              {errorText && (
                <p className="text-[11px] font-medium text-[#B91C1C] dark:text-[#FCA5A5]">
                  {errorText}
                </p>
              )}

              {!user && (editingName || !displayName) ? (
                <form onSubmit={handleSaveName} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="Nhập tên hiển thị của bạn..."
                    className="min-h-[38px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-ink)]"
                  />
                  <button
                    type="submit"
                    className="min-h-[38px] rounded-lg bg-[var(--accent-seal)] px-3 text-xs font-semibold text-white cursor-pointer"
                  >
                    Lưu tên
                  </button>
                </form>
              ) : (
                <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span className="truncate">
                    Đang chat với tên:{' '}
                    <strong className="font-semibold text-[var(--text-ink)]">
                      {displayName || 'Học viên'}
                    </strong>
                    {isAdmin && ' (Quản trị viên)'}
                  </span>
                  {!user && (
                    <button
                      type="button"
                      onClick={() => {
                        setNameDraft(displayName);
                        setEditingName(true);
                      }}
                      className="font-semibold text-[var(--accent-seal)] hover:underline shrink-0 cursor-pointer"
                    >
                      Đổi tên
                    </button>
                  )}
                </div>
              )}

              <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                <input
                  type="text"
                  value={draftMsg}
                  onChange={(e) => setDraftMsg(e.target.value)}
                  maxLength={400}
                  placeholder="Nhập câu hỏi hoặc lời chào..."
                  aria-label="Nội dung tin nhắn chat"
                  className="min-h-[42px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-ink)]"
                />
                <button
                  type="submit"
                  disabled={sending || !draftMsg.trim()}
                  aria-label="Gửi tin nhắn"
                  className="flex h-[42px] w-[42px] items-center justify-center rounded-xl bg-[var(--accent-seal)] text-white transition-colors hover:bg-[var(--accent-seal-hover)] disabled:opacity-40 shrink-0 cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          )}
        </aside>
      )}
    </>
  );
}
