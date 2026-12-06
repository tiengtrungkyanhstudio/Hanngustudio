'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  FileJson,
  Image as ImageIcon,
  Mail,
  MessageSquareHeart,
  Paintbrush,
  Pencil,
  Play,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { BrandSettingsPanel } from '@/components/BrandSettingsPanel';
import { AdminReviewsPanel } from '@/components/AdminReviewsPanel';
import { YouTubeEmbed } from '@/components/YouTubeEmbed';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import { ADMIN_EMAIL, isAdminUser } from '@/lib/validation';
import {
  HSK_LEVELS,
  extractYouTubeVideoId,
  formatHskLabel,
  formatHskOptionLabel,
  normalizeHskLevel,
  normalizeVocabList,
  sanitizeMediaUrl,
  slugifyVietnamese,
  type Lesson,
  type StudyDocument,
  type VocabItem,
} from '@/lib/types';

type AdminTab = 'content' | 'members' | 'branding' | 'reviews';

interface MemberRow {
  id: string;
  email: string | null;
  full_name: string | null;
  role: string | null;
  avatar_url?: string | null;
}

const BASE_LESSON_COLUMNS =
  'id, slug, title, hsk_level, summary, content_markdown, vocab_list, is_published';
const FULL_LESSON_COLUMNS = `${BASE_LESSON_COLUMNS}, youtube_url`;

function isMissingYoutubeColError(
  err: { code?: string | null; message?: string | null; details?: string | null } | null | undefined
): boolean {
  if (!err) return false;
  const text = `${err.message ?? ''} ${err.details ?? ''}`.toLowerCase();
  if (err.code === '42703' || err.code === 'PGRST204') {
    return !text || text.includes('youtube_url');
  }
  return text.includes('youtube_url');
}

function createEmptyVocabRow(): VocabItem {
  return { hanzi: '', pinyin: '', meaning: '' };
}

export default function AdminPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = isAdminUser(profile, user);

  const [activeTab, setActiveTab] = useState<AdminTab>('content');
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [memberSearch, setMemberSearch] = useState('');

  const lessonFormRef = useRef<HTMLElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  // Lesson form state (supports both create & edit)
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [hskLevel, setHskLevel] = useState<number>(1);
  const [summary, setSummary] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [missingYoutubeCol, setMissingYoutubeCol] = useState(false);
  const [contentMarkdown, setContentMarkdown] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [vocabList, setVocabList] = useState<VocabItem[]>([createEmptyVocabRow()]);
  const [bulkVocabText, setBulkVocabText] = useState('');
  const [rawJsonInput, setRawJsonInput] = useState('');
  const [savingLesson, setSavingLesson] = useState(false);
  const [uploadingMediaKey, setUploadingMediaKey] = useState<string | null>(null);
  const [lessonNotice, setLessonNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Document upload form state
  const [docTitle, setDocTitle] = useState('');
  const [docDescription, setDocDescription] = useState('');
  const [docHskLevel, setDocHskLevel] = useState<number>(1);
  const [requiresLogin, setRequiresLogin] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docNotice, setDocNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Existing lists
  const [recentLessons, setRecentLessons] = useState<Lesson[]>([]);
  const [recentDocs, setRecentDocs] = useState<StudyDocument[]>([]);

  useEffect(() => {
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    const loadRecent = async () => {
      setMembersLoading(true);
      setMembersError(null);
      const [lessonsRes, docsRes, membersRes] = await Promise.all([
        supabase
          .from('lessons')
          .select(FULL_LESSON_COLUMNS)
          .order('hsk_level', { ascending: true })
          .order('title', { ascending: true })
          .limit(100),
        supabase
          .from('documents')
          .select('id, title, description, hsk_level, file_path, file_type, requires_login')
          .order('hsk_level', { ascending: true })
          .order('title', { ascending: true })
          .limit(50),
        supabase
          .from('profiles')
          .select('id, email, full_name, role, avatar_url')
          .order('email', { ascending: true })
          .limit(500),
      ]);

      if (lessonsRes.error && isMissingYoutubeColError(lessonsRes.error)) {
        setMissingYoutubeCol(true);
        const fallbackLessons = await supabase
          .from('lessons')
          .select(BASE_LESSON_COLUMNS)
          .order('hsk_level', { ascending: true })
          .order('title', { ascending: true })
          .limit(100);
        if (!fallbackLessons.error && fallbackLessons.data) {
          setRecentLessons(fallbackLessons.data as Lesson[]);
        }
      } else if (!lessonsRes.error && lessonsRes.data) {
        setRecentLessons(lessonsRes.data as Lesson[]);
      }

      if (!docsRes.error && docsRes.data) {
        setRecentDocs(docsRes.data as StudyDocument[]);
      }

      if (membersRes.error) {
        setMembersError(membersRes.error.message);
      } else if (membersRes.data) {
        setMembers(membersRes.data as MemberRow[]);
      }
      setMembersLoading(false);
    };

    void loadRecent();
  }, [isAdmin]);

  const resetLessonForm = () => {
    setEditingLessonId(null);
    setTitle('');
    setSlug('');
    setSlugTouched(false);
    setHskLevel(1);
    setSummary('');
    setYoutubeUrl('');
    setContentMarkdown('');
    setIsPublished(true);
    setVocabList([createEmptyVocabRow()]);
    setBulkVocabText('');
  };

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugTouched) {
      setSlug(slugifyVietnamese(val));
    }
  };

  const handleVocabChange = (
    idx: number,
    field: keyof VocabItem,
    val: string | undefined
  ) => {
    setVocabList((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next: VocabItem = { ...row };
        if (field === 'image_url' || field === 'audio_url') {
          if (val && val.trim()) {
            next[field] = val;
          } else {
            delete next[field];
          }
        } else {
          next[field] = val ?? '';
        }
        return next;
      })
    );
  };

  const handleAddVocabRow = () => {
    setVocabList((prev) => [...prev, createEmptyVocabRow()]);
  };

  const handleRemoveVocabRow = (idx: number) => {
    setVocabList((prev) =>
      prev.length > 1 ? prev.filter((_, i) => i !== idx) : [createEmptyVocabRow()]
    );
  };

  const handleImportBulkVocab = () => {
    const lines = bulkVocabText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const parsed: VocabItem[] = lines.map((line) => {
      const parts = line.split('|').map((p) => p.trim());
      return {
        hanzi: parts[0] ?? '',
        pinyin: parts[1] ?? '',
        meaning: parts[2] ?? '',
      };
    });

    setVocabList((prev) => {
      const nonEmpty = prev.filter((r) => r.hanzi || r.pinyin || r.meaning);
      return [...nonEmpty, ...parsed];
    });
    setBulkVocabText('');
  };

  const handleUploadVocabMedia = async (
    idx: number,
    kind: 'image' | 'audio',
    file: File | null
  ) => {
    if (!file) return;
    setLessonNotice(null);

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const allowedImageExts = ['jpg', 'jpeg', 'png', 'webp'];
    const allowedAudioExts = ['mp3', 'wav', 'm4a'];

    if (kind === 'image' && !allowedImageExts.includes(ext)) {
      setLessonNotice({
        type: 'error',
        text: 'Ảnh minh họa chỉ hỗ trợ định dạng JPG, PNG hoặc WebP.',
      });
      return;
    }

    if (kind === 'audio' && !allowedAudioExts.includes(ext)) {
      setLessonNotice({
        type: 'error',
        text: 'Âm thanh từ vựng chỉ hỗ trợ định dạng MP3, WAV hoặc M4A.',
      });
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    const key = `${idx}-${kind}`;
    setUploadingMediaKey(key);

    try {
      const safeName =
        slugifyVietnamese(file.name.replace(/\.[^/.]+$/, '')) ||
        (kind === 'image' ? 'vocab-image' : 'vocab-audio');
      const folder = kind === 'image' ? 'images' : 'audio';
      const storagePath = `${folder}/${Date.now()}-${idx}-${safeName}.${ext}`;

      const fallbackMime =
        kind === 'image'
          ? ext === 'png'
            ? 'image/png'
            : ext === 'webp'
            ? 'image/webp'
            : 'image/jpeg'
          : ext === 'wav'
          ? 'audio/wav'
          : ext === 'm4a'
          ? 'audio/mp4'
          : 'audio/mpeg';

      const { error: uploadError } = await supabase.storage
        .from('vocab-media')
        .upload(storagePath, file, {
          contentType: file.type || fallbackMime,
          upsert: false,
        });

      if (uploadError) {
        setLessonNotice({
          type: 'error',
          text: `Lỗi tải tệp lên bucket vocab-media: ${uploadError.message}`,
        });
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from('vocab-media')
        .getPublicUrl(storagePath);

      const publicUrl = sanitizeMediaUrl(publicUrlData?.publicUrl);
      if (!publicUrl) {
        setLessonNotice({
          type: 'error',
          text: 'Không lấy được đường dẫn công khai từ bucket vocab-media.',
        });
        return;
      }

      handleVocabChange(idx, kind === 'image' ? 'image_url' : 'audio_url', publicUrl);
    } finally {
      setUploadingMediaKey(null);
    }
  };

  const handlePlayPreviewAudio = (url: string) => {
    const safeUrl = sanitizeMediaUrl(url);
    if (!safeUrl) return;
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
    }
    const audio = new Audio(safeUrl);
    previewAudioRef.current = audio;
    void audio.play().catch(() => {
      setLessonNotice({
        type: 'error',
        text: 'Không thể phát thử tệp âm thanh từ đường dẫn này.',
      });
    });
  };

  const handleStartEditLesson = (lesson: Lesson) => {
    setLessonNotice(null);
    setEditingLessonId(lesson.id);
    setTitle(lesson.title);
    setSlug(lesson.slug);
    setSlugTouched(true);
    const parsedLevel = normalizeHskLevel(lesson.hsk_level) ?? 1;
    setHskLevel(parsedLevel >= 1 && parsedLevel <= 9 ? parsedLevel : 1);
    setSummary(lesson.summary ?? '');
    setYoutubeUrl(lesson.youtube_url ?? '');
    setContentMarkdown(lesson.content_markdown ?? '');
    setIsPublished(Boolean(lesson.is_published));
    const normalizedVocab = normalizeVocabList(lesson.vocab_list);
    setVocabList(normalizedVocab.length > 0 ? normalizedVocab : [createEmptyVocabRow()]);
    lessonFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const applyJsonTextToForm = (rawText: string, sourceLabel: string): boolean => {
    setLessonNotice(null);
    const trimmed = rawText.trim();
    if (!trimmed) {
      setLessonNotice({
        type: 'error',
        text: 'Vui lòng chọn tệp hoặc dán nội dung JSON trước khi nạp.',
      });
      return false;
    }

    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setLessonNotice({
          type: 'error',
          text: 'Dữ liệu JSON không đúng cấu trúc đối tượng bài học.',
        });
        return false;
      }

      const importedTitle = typeof parsed.title === 'string' ? parsed.title.trim() : '';
      const importedSlug =
        typeof parsed.slug === 'string' && parsed.slug.trim()
          ? slugifyVietnamese(parsed.slug)
          : slugifyVietnamese(importedTitle);

      const parsedLevel = normalizeHskLevel(
        parsed.hsk_level as number | string | null | undefined
      );
      const validLevel =
        parsedLevel && parsedLevel >= 1 && parsedLevel <= 9 ? parsedLevel : 1;

      const importedSummary =
        typeof parsed.summary === 'string' ? parsed.summary : '';
      const importedYoutubeUrl =
        typeof parsed.youtube_url === 'string' ? parsed.youtube_url.trim() : '';
      const importedContent =
        typeof parsed.content === 'string'
          ? parsed.content
          : typeof parsed.content_markdown === 'string'
          ? parsed.content_markdown
          : '';
      const importedPublished =
        typeof parsed.is_published === 'boolean' ? parsed.is_published : true;

      const rawVocab = Array.isArray(parsed.vocabulary)
        ? parsed.vocabulary
        : Array.isArray(parsed.vocab_list)
        ? parsed.vocab_list
        : [];
      const importedVocab = normalizeVocabList(rawVocab);

      setEditingLessonId(null);
      setTitle(importedTitle);
      setSlug(importedSlug);
      setSlugTouched(Boolean(typeof parsed.slug === 'string' && parsed.slug.trim()));
      setHskLevel(validLevel);
      setSummary(importedSummary);
      setYoutubeUrl(importedYoutubeUrl);
      setContentMarkdown(importedContent);
      setIsPublished(importedPublished);
      setVocabList(importedVocab.length > 0 ? importedVocab : [createEmptyVocabRow()]);

      setLessonNotice({
        type: 'success',
        text: `Đã nạp dữ liệu từ ${sourceLabel} (${importedVocab.length} từ vựng${importedYoutubeUrl ? ', có link YouTube' : ''}). Kiểm tra lại nội dung rồi bấm Lưu bài học.`,
      });
      return true;
    } catch {
      setLessonNotice({
        type: 'error',
        text: 'Không thể đọc JSON. Vui lòng kiểm tra cú pháp JSON hợp lệ.',
      });
      return false;
    }
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const rawText = await file.text();
    applyJsonTextToForm(rawText, `"${file.name}"`);
  };

  const handleImportPastedJson = () => {
    const ok = applyJsonTextToForm(rawJsonInput, 'mã JSON đã dán');
    if (ok) {
      setRawJsonInput('');
    }
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    setLessonNotice(null);

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    const cleanSlug = slugifyVietnamese(slug || title);
    if (!cleanSlug) {
      setLessonNotice({ type: 'error', text: 'Vui lòng nhập slug hợp lệ cho bài học.' });
      return;
    }

    const cleanedVocab = vocabList
      .map((v) => {
        const item: VocabItem = {
          hanzi: v.hanzi.trim(),
          pinyin: v.pinyin.trim(),
          meaning: v.meaning.trim(),
        };
        const img = sanitizeMediaUrl(v.image_url);
        const aud = sanitizeMediaUrl(v.audio_url);
        if (img) item.image_url = img;
        if (aud) item.audio_url = aud;
        return item;
      })
      .filter((v) => v.hanzi || v.pinyin || v.meaning);

    const trimmedYoutube = youtubeUrl.trim();
    if (trimmedYoutube && !extractYouTubeVideoId(trimmedYoutube)) {
      setLessonNotice({
        type: 'error',
        text: 'Link YouTube chưa đúng định dạng (hỗ trợ youtube.com/watch?v=..., youtu.be/..., youtube.com/shorts/...).',
      });
      return;
    }

    setSavingLesson(true);
    try {
      const basePayload = {
        slug: cleanSlug,
        title: title.trim(),
        hsk_level: hskLevel,
        summary: summary.trim(),
        content_markdown: contentMarkdown,
        vocab_list: cleanedVocab,
        is_published: isPublished,
      };
      const fullPayload = {
        ...basePayload,
        youtube_url: trimmedYoutube || null,
      };

      if (editingLessonId) {
        let savedData: Lesson | null = null;
        let usedFallbackWithoutCol = false;

        const { data, error } = await supabase
          .from('lessons')
          .update(fullPayload)
          .eq('id', editingLessonId)
          .select(FULL_LESSON_COLUMNS)
          .single();

        if (error && isMissingYoutubeColError(error)) {
          setMissingYoutubeCol(true);
          usedFallbackWithoutCol = true;
          const fallbackRes = await supabase
            .from('lessons')
            .update(basePayload)
            .eq('id', editingLessonId)
            .select(BASE_LESSON_COLUMNS)
            .single();

          if (fallbackRes.error) {
            setLessonNotice({ type: 'error', text: fallbackRes.error.message });
            return;
          }
          savedData = (fallbackRes.data as Lesson | null) ?? null;
        } else if (error) {
          setLessonNotice({ type: 'error', text: error.message });
          return;
        } else {
          savedData = (data as Lesson | null) ?? null;
        }

        if (savedData) {
          setRecentLessons((prev) =>
            prev.map((item) => (item.id === savedData.id ? savedData : item))
          );
        }

        resetLessonForm();
        setLessonNotice({
          type: 'success',
          text:
            usedFallbackWithoutCol && trimmedYoutube
              ? `Đã cập nhật bài học (/bai-hoc/${cleanSlug}), nhưng bảng lessons chưa có cột youtube_url để lưu link video.`
              : `Đã cập nhật bài học (/bai-hoc/${cleanSlug}).`,
        });
        return;
      }

      let savedNew: Lesson | null = null;
      let usedFallbackWithoutCol = false;

      const { data, error } = await supabase
        .from('lessons')
        .insert(fullPayload)
        .select(FULL_LESSON_COLUMNS)
        .single();

      if (error && isMissingYoutubeColError(error)) {
        setMissingYoutubeCol(true);
        usedFallbackWithoutCol = true;
        const fallbackRes = await supabase
          .from('lessons')
          .insert(basePayload)
          .select(BASE_LESSON_COLUMNS)
          .single();

        if (fallbackRes.error) {
          setLessonNotice({ type: 'error', text: fallbackRes.error.message });
          return;
        }
        savedNew = (fallbackRes.data as Lesson | null) ?? null;
      } else if (error) {
        setLessonNotice({ type: 'error', text: error.message });
        return;
      } else {
        savedNew = (data as Lesson | null) ?? null;
      }

      if (savedNew) {
        setRecentLessons((prev) => [savedNew, ...prev]);
      }

      resetLessonForm();
      setLessonNotice({
        type: 'success',
        text:
          usedFallbackWithoutCol && trimmedYoutube
            ? `Đã lưu bài học mới (/bai-hoc/${cleanSlug}), nhưng bảng lessons chưa có cột youtube_url để lưu link video.`
            : `Đã lưu bài học mới (/bai-hoc/${cleanSlug}).`,
      });
    } finally {
      setSavingLesson(false);
    }
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    setDocNotice(null);

    if (!selectedFile) {
      setDocNotice({ type: 'error', text: 'Vui lòng chọn tệp PDF hoặc MP3.' });
      return;
    }

    const ext = selectedFile.name.split('.').pop()?.toLowerCase() ?? '';
    if (ext !== 'pdf' && ext !== 'mp3') {
      setDocNotice({
        type: 'error',
        text: 'Chỉ chấp nhận định dạng PDF hoặc MP3.',
      });
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    const baseName = slugifyVietnamese(selectedFile.name.replace(/\.[^/.]+$/, '')) || 'tai-lieu';
    const filePath = `hsk-${docHskLevel}/${Date.now()}-${baseName}.${ext}`;

    setUploadingDoc(true);
    try {
      const { error: uploadError } = await supabase.storage
        .from('tai-lieu')
        .upload(filePath, selectedFile, {
          contentType: ext === 'pdf' ? 'application/pdf' : 'audio/mpeg',
          upsert: false,
        });

      if (uploadError) {
        setDocNotice({ type: 'error', text: `Lỗi tải file lên Storage: ${uploadError.message}` });
        return;
      }

      const { data: docData, error: insertError } = await supabase
        .from('documents')
        .insert({
          title: docTitle.trim(),
          description: docDescription.trim() || null,
          hsk_level: docHskLevel,
          file_path: filePath,
          file_type: ext,
          requires_login: requiresLogin,
        })
        .select('id, title, description, hsk_level, file_path, file_type, requires_login')
        .single();

      if (insertError) {
        await supabase.storage.from('tai-lieu').remove([filePath]);
        setDocNotice({ type: 'error', text: `Lỗi lưu bảng documents: ${insertError.message}` });
        return;
      }

      if (docData) {
        setRecentDocs((prev) => [docData as StudyDocument, ...prev]);
      }

      setDocTitle('');
      setDocDescription('');
      setSelectedFile(null);
      setDocNotice({
        type: 'success',
        text: 'Đã tải tệp lên bucket tai-lieu và lưu vào bảng documents.',
      });
    } finally {
      setUploadingDoc(false);
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-muted)]">
          Đang xác thực quyền quản trị...
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 sm:py-16">
        <div className="rounded-2xl border border-[var(--accent-gold)]/45 bg-[var(--bg-surface)] p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--accent-gold)]/50 bg-[var(--bg-subtle)] text-[var(--accent-seal)]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-bold text-[var(--text-ink)]">
            Khu vực dành cho quản trị viên
          </h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            Trang quản trị chỉ hiển thị và hoạt động khi tài khoản của bạn là{' '}
            <strong className="font-semibold text-[var(--text-ink)]">Quản trị viên</strong> hoặc có{' '}
            <code className="font-mono text-xs text-[var(--accent-seal)]">role = &apos;admin&apos;</code>{' '}
            trong bảng <code className="font-mono text-xs">profiles</code>.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {!user ? (
              <Link
                href="/dang-nhap"
                className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--accent-gold)]/45 bg-[var(--accent-seal)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-seal-hover)]"
              >
                Đăng nhập tài khoản Admin
              </Link>
            ) : (
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--accent-seal)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-seal-hover)]"
              >
                Quay về trang chủ
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  const successBannerClass =
    'border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF]/35 dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]';
  const errorBannerClass =
    'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#991B1B] dark:border-[#EF4444]/35 dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]';

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <header className="mb-6 flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-gold)]/60 bg-[var(--accent-gold)]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#B45309] dark:text-[#FBBF24]">
              <ShieldCheck className="h-3 w-3" />
              <span>Quản trị viên</span>
            </span>
            <span className="font-semibold text-[var(--text-ink)]">
              {profile?.full_name || 'Quản trị viên'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[11px] text-[var(--accent-seal)]">
              {user?.email || profile?.email || ADMIN_EMAIL}
            </span>
          </div>
          <h1 className="font-display mt-1.5 text-2xl font-bold text-[var(--text-ink)] sm:text-3xl">
            {activeTab === 'content'
              ? 'Quản lý bài học & Kho tài liệu'
              : activeTab === 'members'
              ? 'Thành viên & Gmail đã đăng ký'
              : activeTab === 'branding'
              ? 'Giao diện & Thương hiệu'
              : 'Đánh giá & Cộng đồng'}
          </h1>
        </div>

        {/* Admin Tab Switcher */}
        <div
          role="tablist"
          aria-label="Khu vực quản trị"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'content'}
            onClick={() => setActiveTab('content')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'content'
                ? 'bg-[var(--accent-seal)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-ink)]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Bài học & Tài liệu</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'members'}
            onClick={() => setActiveTab('members')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'members'
                ? 'bg-[var(--accent-seal)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-ink)]'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Thành viên ({members.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'branding'}
            onClick={() => setActiveTab('branding')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'branding'
                ? 'bg-[var(--accent-seal)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-ink)]'
            }`}
          >
            <Paintbrush className="h-3.5 w-3.5" />
            <span>Giao diện & Thương hiệu</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'reviews'}
            onClick={() => setActiveTab('reviews')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'reviews'
                ? 'bg-[var(--accent-seal)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-ink)]'
            }`}
          >
            <MessageSquareHeart className="h-3.5 w-3.5" />
            <span>Đánh giá & Cộng đồng</span>
          </button>
        </div>
      </header>

      {activeTab === 'branding' ? (
        <BrandSettingsPanel />
      ) : activeTab === 'reviews' ? (
        <AdminReviewsPanel />
      ) : activeTab === 'members' ? (
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
          <div className="flex flex-col gap-3 border-b border-[var(--border-hairline)] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--text-ink)]">
                Danh sách tài khoản &amp; Gmail đầy đủ (Chỉ Quản trị viên)
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Ở các khu vực công khai (Thảo luận, Cộng đồng, Đánh giá), Gmail học viên được tự
                động che dạng <code className="font-mono">hoc***@gmail.com</code>. Chỉ Quản trị
                viên xem được đầy đủ Gmail tại đây.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Tìm theo tên hoặc Gmail..."
                aria-label="Tìm kiếm thành viên"
                className="min-h-[40px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-9 pr-3 text-xs text-[var(--text-ink)]"
              />
            </div>
          </div>

          {membersError && (
            <div className="mt-4 rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] p-3 text-xs text-[#991B1B] dark:border-[#EF4444]/35 dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]">
              Không thể tải danh sách hồ sơ: {membersError}
            </div>
          )}

          {membersLoading ? (
            <p className="mt-5 text-xs text-[var(--text-muted)]">Đang tải danh sách thành viên...</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-semibold text-[var(--text-muted)]">
                    <th className="px-3 py-2.5">Tên hiển thị</th>
                    <th className="px-3 py-2.5">Gmail đăng ký (Đầy đủ)</th>
                    <th className="px-3 py-2.5">Vai trò</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {members
                    .filter((m) => {
                      const q = memberSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        (m.full_name ?? '').toLowerCase().includes(q) ||
                        (m.email ?? '').toLowerCase().includes(q)
                      );
                    })
                    .map((m) => {
                      const rowIsAdmin =
                        m.role === 'admin' ||
                        (m.email ?? '').trim().toLowerCase() === ADMIN_EMAIL;
                      return (
                        <tr key={m.id} className="hover:bg-[var(--bg-canvas)]">
                          <td className="px-3 py-3 font-semibold text-[var(--text-ink)]">
                            {m.full_name?.trim() || 'Chưa đặt tên'}
                          </td>
                          <td className="px-3 py-3 font-mono text-[var(--accent-seal)]">
                            <span className="inline-flex items-center gap-1.5">
                              <Mail className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                              <span>{m.email || '—'}</span>
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            {rowIsAdmin ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-gold)]/60 bg-[var(--accent-gold)]/15 px-2 py-0.5 text-[10px] font-bold text-[#B45309] dark:text-[#FBBF24]">
                                <ShieldCheck className="h-3 w-3" />
                                <span>Quản trị viên</span>
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                                Học viên
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  {members.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-3 py-6 text-center text-[var(--text-muted)]">
                        Chưa có dữ liệu thành viên trong bảng profiles.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        /* Split View: Left = Create/Edit Lesson, Right = Upload PDF/MP3 + Recent Inventory */
        <div className="split-view-grid">
          {/* Left Column: Add or Edit Lesson */}
          <section
            ref={lessonFormRef}
            className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[var(--text-ink)]">
                  {editingLessonId
                    ? 'Chỉnh sửa bài học (bảng lessons)'
                    : 'Thêm bài học mới (bảng lessons)'}
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Bài học đã xuất bản sẽ tự động hiển thị trên trang chủ và sitemap.xml.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={jsonInputRef}
                  type="file"
                  accept=".json,.txt,application/json,text/plain"
                  onChange={handleImportJsonFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => jsonInputRef.current?.click()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileJson className="h-4 w-4 text-[var(--accent-seal)]" />
                  <span>Nhập từ file JSON</span>
                </button>

                {editingLessonId && (
                  <button
                    type="button"
                    onClick={() => {
                      resetLessonForm();
                      setLessonNotice(null);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-ink)] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Hủy sửa</span>
                  </button>
                )}
              </div>
            </div>

            {/* Direct JSON Paste Box (ideal for iOS/iPhone clipboard) */}
            <div className="mt-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
              <label
                htmlFor="raw-json-paste"
                className="block text-xs font-semibold text-[var(--text-ink)]"
              >
                Dán mã JSON trực tiếp
              </label>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                Dán trực tiếp đoạn mã JSON bài học từ bộ nhớ tạm (không cần lưu ra tệp) rồi bấm nạp.
              </p>
              <textarea
                id="raw-json-paste"
                rows={3}
                value={rawJsonInput}
                onChange={(e) => setRawJsonInput(e.target.value)}
                placeholder='{"title": "Bài 1...", "hsk_level": 1, "youtube_url": "https://youtu.be/...", "summary": "...", "content": "...", "vocabulary": [...]}'
                className="mt-2 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 font-mono text-xs text-[var(--text-ink)]"
              />
              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={handleImportPastedJson}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileJson className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
                  <span>Nạp dữ liệu vào form</span>
                </button>
              </div>
            </div>

            {editingLessonId && (
              <div className="mt-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs text-[var(--text-ink)]">
                Đang chỉnh sửa bài học: <strong className="font-semibold">{title || slug}</strong>
              </div>
            )}

            {lessonNotice && (
              <div
                role="status"
                className={`mt-4 rounded-lg border p-3 text-xs font-medium ${
                  lessonNotice.type === 'success' ? successBannerClass : errorBannerClass
                }`}
              >
                {lessonNotice.text}
              </div>
            )}

            <form onSubmit={handleSaveLesson} className="mt-5 space-y-4">
              <div>
                <label htmlFor="lesson-title" className="block text-xs font-semibold text-[var(--text-ink)]">
                  Tiêu đề bài học
                </label>
                <input
                  id="lesson-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="Bài 1: Chào hỏi và giới thiệu tên"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-ink)]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="lesson-slug" className="block text-xs font-semibold text-[var(--text-ink)]">
                    Đường dẫn Slug
                  </label>
                  <input
                    id="lesson-slug"
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(e.target.value);
                    }}
                    placeholder="bai-1-chao-hoi"
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 font-mono text-xs text-[var(--text-ink)]"
                  />
                </div>

                <div>
                  <label htmlFor="lesson-hsk" className="block text-xs font-semibold text-[var(--text-ink)]">
                    Cấp độ HSK
                  </label>
                  <select
                    id="lesson-hsk"
                    value={hskLevel}
                    onChange={(e) => setHskLevel(Number(e.target.value))}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-ink)]"
                  >
                    {HSK_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {formatHskOptionLabel(lvl)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="lesson-summary" className="block text-xs font-semibold text-[var(--text-ink)]">
                  Tóm tắt ngắn (SEO Description)
                </label>
                <textarea
                  id="lesson-summary"
                  rows={2}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Mô tả nội dung chính của bài giảng..."
                  className="mt-1.5 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-ink)]"
                />
              </div>

              {/* YouTube Video URL + Live 16:9 Preview */}
              <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="lesson-youtube"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-ink)]"
                  >
                    <Video className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
                    <span>Link Video bài giảng YouTube (tùy chọn)</span>
                  </label>
                  {youtubeUrl.trim() && (
                    <button
                      type="button"
                      onClick={() => setYoutubeUrl('')}
                      className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--accent-seal)] cursor-pointer"
                    >
                      Xóa link
                    </button>
                  )}
                </div>
                <input
                  id="lesson-youtube"
                  type="url"
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... hoặc https://youtu.be/... hoặc .../shorts/..."
                  className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-sm text-[var(--text-ink)]"
                />
                {youtubeUrl.trim() ? (
                  extractYouTubeVideoId(youtubeUrl) ? (
                    <div className="space-y-2 pt-1">
                      <p className="text-[11px] font-medium text-[#0F766E] dark:text-[#5EEAD4]">
                        Đã nhận diện Video ID:{' '}
                        <code className="font-mono">{extractYouTubeVideoId(youtubeUrl)}</code>
                      </p>
                      <YouTubeEmbed
                        url={youtubeUrl}
                        title={title || 'Xem trước video bài giảng'}
                        className="max-w-md"
                      />
                    </div>
                  ) : (
                    <p className="text-[11px] font-medium text-[#B91C1C] dark:text-[#FCA5A5]">
                      Chưa nhận diện được Video ID YouTube hợp lệ (hỗ trợ watch?v=, youtu.be/ và shorts/).
                    </p>
                  )
                ) : (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Hỗ trợ link youtube.com/watch?v=..., youtu.be/... và youtube.com/shorts/...
                  </p>
                )}

                {missingYoutubeCol && (
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 text-[11px] text-[var(--text-muted)]">
                    <p className="font-semibold text-[var(--text-ink)]">
                      Lưu ý cột dữ liệu Supabase:
                    </p>
                    <p className="mt-0.5">
                      Bảng <code className="font-mono">lessons</code> chưa có cột{' '}
                      <code className="font-mono">youtube_url</code>. Chạy lệnh sau trong Supabase SQL Editor để bật lưu video:
                    </p>
                    <code className="mt-1 block overflow-x-auto rounded bg-[var(--bg-canvas)] px-2 py-1 font-mono text-[10px] text-[var(--accent-seal)]">
                      ALTER TABLE public.lessons ADD COLUMN IF NOT EXISTS youtube_url text;
                    </code>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="lesson-md" className="block text-xs font-semibold text-[var(--text-ink)]">
                  Nội dung bài giảng (Markdown)
                </label>
                <textarea
                  id="lesson-md"
                  rows={6}
                  required
                  value={contentMarkdown}
                  onChange={(e) => setContentMarkdown(e.target.value)}
                  placeholder="## Ngữ pháp trọng tâm&#10;..."
                  className="mt-1.5 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 font-mono text-xs text-[var(--text-ink)]"
                />
              </div>

              {/* Vocab List Builder with Per-Word Image & Audio Upload to vocab-media */}
              <div className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-[var(--text-ink)]">
                      Bảng từ vựng (vocab_list · {vocabList.length} dòng)
                    </span>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Tải ảnh (JPG/PNG/WebP) và âm thanh (MP3/WAV/M4A) trực tiếp lên bucket{' '}
                      <code className="font-mono">vocab-media</code>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddVocabRow}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Thêm từ</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {vocabList.map((row, idx) => {
                    const uploadingImg = uploadingMediaKey === `${idx}-image`;
                    const uploadingAud = uploadingMediaKey === `${idx}-audio`;
                    const safeImgPreview = sanitizeMediaUrl(row.image_url);
                    const safeAudUrl = sanitizeMediaUrl(row.audio_url);

                    return (
                      <div
                        key={idx}
                        className="space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
                      >
                        <div className="grid grid-cols-12 items-center gap-2">
                          <input
                            type="text"
                            value={row.hanzi}
                            onChange={(e) => handleVocabChange(idx, 'hanzi', e.target.value)}
                            placeholder="你好"
                            aria-label={`Chữ Hán dòng ${idx + 1}`}
                            className="col-span-3 min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-hanzi text-sm text-[var(--text-ink)]"
                          />
                          <input
                            type="text"
                            value={row.pinyin}
                            onChange={(e) => handleVocabChange(idx, 'pinyin', e.target.value)}
                            placeholder="nǐ hǎo"
                            aria-label={`Pinyin dòng ${idx + 1}`}
                            className="col-span-4 min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-ink)]"
                          />
                          <input
                            type="text"
                            value={row.meaning}
                            onChange={(e) => handleVocabChange(idx, 'meaning', e.target.value)}
                            placeholder="Xin chào"
                            aria-label={`Nghĩa dòng ${idx + 1}`}
                            className="col-span-4 min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-ink)]"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveVocabRow(idx)}
                            aria-label={`Xóa dòng ${idx + 1}`}
                            className="col-span-1 flex h-10 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--accent-seal)] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        {/* Image & Audio Media Controls */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                          {/* Image Upload / Preview / Clear */}
                          <div className="flex flex-wrap items-center gap-2">
                            {safeImgPreview && (
                              <img
                                src={safeImgPreview}
                                alt={`Xem trước ${row.hanzi || 'từ vựng'}`}
                                referrerPolicy="no-referrer"
                                className="h-9 w-9 rounded-lg border border-[var(--border-hairline)] object-cover shrink-0"
                              />
                            )}

                            <label className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer">
                              <ImageIcon className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                              <span>
                                {uploadingImg
                                  ? 'Đang tải ảnh...'
                                  : safeImgPreview
                                  ? 'Đổi ảnh'
                                  : 'Tải ảnh'}
                              </span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                                disabled={uploadingImg}
                                onChange={(e) => {
                                  const file = e.target.files?.[0] ?? null;
                                  e.target.value = '';
                                  void handleUploadVocabMedia(idx, 'image', file);
                                }}
                                className="hidden"
                              />
                            </label>

                            {row.image_url && (
                              <button
                                type="button"
                                onClick={() => handleVocabChange(idx, 'image_url', undefined)}
                                aria-label={`Xóa ảnh dòng ${idx + 1}`}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-seal)] cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                                <span>Xóa ảnh</span>
                              </button>
                            )}
                          </div>

                          {/* Audio Upload / Play Test / Clear */}
                          <div className="flex flex-wrap items-center gap-2">
                            {safeAudUrl && (
                              <button
                                type="button"
                                onClick={() => handlePlayPreviewAudio(safeAudUrl)}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#0F766E]/30 bg-[#F0FDFA] px-2.5 py-1 text-xs font-medium text-[#0F766E] hover:bg-[#CCFBF1] dark:border-[#2DD4BF]/35 dark:bg-[#0F766E]/20 dark:text-[#5EEAD4] cursor-pointer"
                              >
                                <Play className="h-3 w-3" />
                                <span>Nghe thử</span>
                              </button>
                            )}

                            <label className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer">
                              <Volume2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                              <span>
                                {uploadingAud
                                  ? 'Đang tải tiếng...'
                                  : safeAudUrl
                                  ? 'Đổi tiếng'
                                  : 'Tải tiếng'}
                              </span>
                              <input
                                type="file"
                                accept="audio/mpeg,audio/wav,audio/mp4,audio/x-m4a,.mp3,.wav,.m4a"
                                disabled={uploadingAud}
                                onChange={(e) => {
                                  const file = e.target.files?.[0] ?? null;
                                  e.target.value = '';
                                  void handleUploadVocabMedia(idx, 'audio', file);
                                }}
                                className="hidden"
                              />
                            </label>

                            {row.audio_url && (
                              <button
                                type="button"
                                onClick={() => handleVocabChange(idx, 'audio_url', undefined)}
                                aria-label={`Xóa âm thanh dòng ${idx + 1}`}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-seal)] cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                                <span>Xóa tiếng</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="border-t border-[var(--border-hairline)] pt-3">
                  <label htmlFor="bulk-vocab" className="block text-[11px] font-medium text-[var(--text-muted)]">
                    Nhập nhanh nhiều dòng (định dạng: Chữ Hán | Pinyin | Nghĩa)
                  </label>
                  <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                    <textarea
                      id="bulk-vocab"
                      rows={2}
                      value={bulkVocabText}
                      onChange={(e) => setBulkVocabText(e.target.value)}
                      placeholder="谢谢 | xièxie | Cảm ơn"
                      className="flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-xs text-[var(--text-ink)]"
                    />
                    <button
                      type="button"
                      onClick={handleImportBulkVocab}
                      className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Chèn vào bảng
                    </button>
                  </div>
                </div>
              </div>

              <label className="flex min-h-[40px] items-center gap-2.5 text-sm text-[var(--text-ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent-seal)]"
                />
                <span>Xuất bản công khai ngay (is_published = true)</span>
              </label>

              <button
                type="submit"
                disabled={savingLesson}
                className="min-h-[44px] w-full rounded-lg bg-[var(--accent-seal)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] disabled:opacity-50 cursor-pointer"
              >
                {savingLesson
                  ? 'Đang lưu...'
                  : editingLessonId
                  ? 'Lưu cập nhật'
                  : 'Lưu bài học mới'}
              </button>
            </form>
          </section>

          {/* Right Column: Upload Document to bucket 'tai-lieu' + Recent Inventory */}
          <div className="space-y-6">
            <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
              <h2 className="font-display text-xl font-bold text-[var(--text-ink)]">
                Tải tài liệu lên bucket tai-lieu
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Tải lên file PDF hoặc MP3 và tự động ghi dữ liệu vào bảng documents.
              </p>

              {docNotice && (
                <div
                  role="status"
                  className={`mt-4 rounded-lg border p-3 text-xs font-medium ${
                    docNotice.type === 'success' ? successBannerClass : errorBannerClass
                  }`}
                >
                  {docNotice.text}
                </div>
              )}

              <form onSubmit={handleUploadDocument} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="doc-title" className="block text-xs font-semibold text-[var(--text-ink)]">
                    Tên tài liệu
                  </label>
                  <input
                    id="doc-title"
                    type="text"
                    required
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="Giáo trình HSK 1 – Tập viết chữ Hán"
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-ink)]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="doc-hsk" className="block text-xs font-semibold text-[var(--text-ink)]">
                      Cấp độ HSK
                    </label>
                    <select
                      id="doc-hsk"
                      value={docHskLevel}
                      onChange={(e) => setDocHskLevel(Number(e.target.value))}
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-ink)]"
                    >
                      {HSK_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {formatHskOptionLabel(lvl)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="doc-file" className="block text-xs font-semibold text-[var(--text-ink)]">
                      Chọn file (PDF / MP3)
                    </label>
                    <input
                      id="doc-file"
                      type="file"
                      accept=".pdf,.mp3,application/pdf,audio/mpeg"
                      required
                      onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                      className="mt-1.5 block min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2 text-xs text-[var(--text-ink)]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="doc-desc" className="block text-xs font-semibold text-[var(--text-ink)]">
                    Mô tả tài liệu
                  </label>
                  <textarea
                    id="doc-desc"
                    rows={2}
                    value={docDescription}
                    onChange={(e) => setDocDescription(e.target.value)}
                    placeholder="Ghi chú nội dung file PDF hoặc bài nghe MP3..."
                    className="mt-1.5 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-ink)]"
                  />
                </div>

                <label className="flex min-h-[40px] items-center gap-2.5 text-sm text-[var(--text-ink)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={requiresLogin}
                    onChange={(e) => setRequiresLogin(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent-seal)]"
                  />
                  <span>Yêu cầu đăng nhập để tải (requires_login = true)</span>
                </label>

                <button
                  type="submit"
                  disabled={uploadingDoc}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[var(--accent-gold)]/45 bg-[var(--accent-seal)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] disabled:opacity-50 cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  <span>{uploadingDoc ? 'Đang tải lên...' : 'Tải lên & Lưu tài liệu'}</span>
                </button>
              </form>
            </section>

            {/* Quick Inventory List with Direct Edit Button */}
            <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
              <h3 className="font-display text-base font-bold text-[var(--text-ink)]">
                Dữ liệu hiện có
              </h3>

              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-xs font-semibold text-[var(--text-muted)]">
                    Danh sách bài học ({recentLessons.length})
                  </p>
                  <ul className="mt-2 max-h-80 divide-y divide-[var(--border-hairline)] overflow-y-auto text-sm">
                    {recentLessons.map((item) => {
                      const isEditingThis = editingLessonId === item.id;
                      return (
                        <li
                          key={item.id}
                          className={`flex items-center justify-between gap-3 py-2.5 ${
                            isEditingThis ? 'bg-[var(--bg-canvas)] px-2 -mx-2 rounded-lg' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[var(--text-ink)]">{item.title}</p>
                            <p className="text-xs text-[var(--text-muted)]">
                              {formatHskLabel(item.hsk_level)} ·{' '}
                              {normalizeVocabList(item.vocab_list).length} từ ·{' '}
                              {item.is_published ? 'Đã xuất bản' : 'Bản nháp'}
                              {extractYouTubeVideoId(item.youtube_url) ? ' · Video YouTube' : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStartEditLesson(item)}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                              <span>Sửa</span>
                            </button>
                            {item.is_published && (
                              <Link
                                href={`/bai-hoc/${item.slug}`}
                                className="inline-flex min-h-[36px] items-center px-2 text-xs font-semibold text-[var(--accent-seal)] hover:underline whitespace-nowrap"
                              >
                                Xem
                              </Link>
                            )}
                          </div>
                        </li>
                      );
                    })}
                    {recentLessons.length === 0 && (
                      <li className="py-2 text-xs text-[var(--text-muted)]">Chưa có bài học nào.</li>
                    )}
                  </ul>
                </div>

                <div className="border-t border-[var(--border-hairline)] pt-4">
                  <p className="text-xs font-semibold text-[var(--text-muted)]">
                    Tài liệu gần đây ({recentDocs.length})
                  </p>
                  <ul className="mt-2 max-h-60 divide-y divide-[var(--border-hairline)] overflow-y-auto text-sm">
                    {recentDocs.map((doc) => (
                      <li key={doc.id} className="flex items-center justify-between gap-3 py-2">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[var(--text-ink)]">{doc.title}</p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {formatHskLabel(doc.hsk_level)} · {doc.file_type.toUpperCase()}
                          </p>
                        </div>
                        <Link
                          href="/tai-lieu"
                          className="text-xs font-semibold text-[var(--accent-seal)] hover:underline whitespace-nowrap shrink-0"
                        >
                          Kho tài liệu
                        </Link>
                      </li>
                    ))}
                    {recentDocs.length === 0 && (
                      <li className="py-2 text-xs text-[var(--text-muted)]">Chưa có tài liệu nào.</li>
                    )}
                  </ul>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
