'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  FileJson,
  Image as ImageIcon,
  Pencil,
  Play,
  Plus,
  ShieldAlert,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  HSK_LEVELS,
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

function createEmptyVocabRow(): VocabItem {
  return { hanzi: '', pinyin: '', meaning: '' };
}

export default function AdminPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = Boolean(user && profile?.role === 'admin');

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
      const [lessonsRes, docsRes] = await Promise.all([
        supabase
          .from('lessons')
          .select('id, slug, title, hsk_level, summary, content_markdown, vocab_list, is_published')
          .order('hsk_level', { ascending: true })
          .order('title', { ascending: true })
          .limit(100),
        supabase
          .from('documents')
          .select('id, title, description, hsk_level, file_path, file_type, requires_login')
          .order('hsk_level', { ascending: true })
          .order('title', { ascending: true })
          .limit(50),
      ]);

      if (!lessonsRes.error && lessonsRes.data) {
        setRecentLessons(lessonsRes.data as Lesson[]);
      }
      if (!docsRes.error && docsRes.data) {
        setRecentDocs(docsRes.data as StudyDocument[]);
      }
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
      setContentMarkdown(importedContent);
      setIsPublished(importedPublished);
      setVocabList(importedVocab.length > 0 ? importedVocab : [createEmptyVocabRow()]);

      setLessonNotice({
        type: 'success',
        text: `Đã nạp dữ liệu từ ${sourceLabel} (${importedVocab.length} từ vựng). Kiểm tra lại nội dung, gắn thêm ảnh/tiếng nếu cần rồi bấm Xuất bản.`,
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

    setSavingLesson(true);
    try {
      const payload = {
        slug: cleanSlug,
        title: title.trim(),
        hsk_level: hskLevel,
        summary: summary.trim(),
        content_markdown: contentMarkdown,
        vocab_list: cleanedVocab,
        is_published: isPublished,
      };

      if (editingLessonId) {
        const { data, error } = await supabase
          .from('lessons')
          .update(payload)
          .eq('id', editingLessonId)
          .select('id, slug, title, hsk_level, summary, content_markdown, vocab_list, is_published')
          .single();

        if (error) {
          setLessonNotice({ type: 'error', text: error.message });
          return;
        }

        if (data) {
          const updated = data as Lesson;
          setRecentLessons((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item))
          );
        }

        resetLessonForm();
        setLessonNotice({
          type: 'success',
          text: `Đã cập nhật bài học (/bai-hoc/${cleanSlug}).`,
        });
        return;
      }

      const { data, error } = await supabase
        .from('lessons')
        .insert(payload)
        .select('id, slug, title, hsk_level, summary, content_markdown, vocab_list, is_published')
        .single();

      if (error) {
        setLessonNotice({ type: 'error', text: error.message });
        return;
      }

      if (data) {
        setRecentLessons((prev) => [data as Lesson, ...prev]);
      }

      resetLessonForm();
      setLessonNotice({
        type: 'success',
        text: `Đã lưu bài học mới (/bai-hoc/${cleanSlug}).`,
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
        <div className="rounded-2xl border border-[#E5E0D8] bg-white p-8 text-sm text-[#57534E]">
          Đang xác thực quyền quản trị...
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 sm:py-16">
        <div className="rounded-2xl border border-[#E5E0D8] bg-white p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#B91C1C]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-bold text-[#1C1917]">
            Khu vực dành cho quản trị viên
          </h1>
          <p className="mt-2 text-sm text-[#57534E]">
            Trang quản trị chỉ hiển thị và hoạt động khi tài khoản của bạn có{' '}
            <code className="font-mono text-xs text-[#991B1B]">role = &apos;admin&apos;</code>{' '}
            trong bảng <code className="font-mono text-xs">profiles</code>.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {!user ? (
              <Link
                href="/dang-nhap"
                className="inline-flex min-h-[44px] items-center rounded-lg bg-[#B91C1C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#991B1B]"
              >
                Đăng nhập tài khoản Admin
              </Link>
            ) : (
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center rounded-lg bg-[#1C1917] px-5 py-2.5 text-sm font-semibold text-white"
              >
                Quay về trang chủ
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <header className="mb-6 border-b border-[#E5E0D8] pb-5">
        <p className="text-xs font-medium text-[#57534E]">
          Quản trị viên · {profile?.full_name || profile?.email}
        </p>
        <h1 className="font-display mt-1 text-2xl font-bold text-[#1C1917] sm:text-3xl">
          Quản lý bài học & Kho tài liệu
        </h1>
      </header>

      {/* Split View: Left = Create/Edit Lesson, Right = Upload PDF/MP3 + Recent Inventory */}
      <div className="split-view-grid">
        {/* Left Column: Add or Edit Lesson */}
        <section
          ref={lessonFormRef}
          className="rounded-2xl border border-[#E5E0D8] bg-white p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#1C1917]">
                {editingLessonId
                  ? 'Chỉnh sửa bài học (bảng lessons)'
                  : 'Thêm bài học mới (bảng lessons)'}
              </h2>
              <p className="mt-1 text-xs text-[#57534E]">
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
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3.5 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#F3F1EC] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileJson className="h-4 w-4 text-[#B91C1C]" />
                <span>Nhập từ file JSON</span>
              </button>

              {editingLessonId && (
                <button
                  type="button"
                  onClick={() => {
                    resetLessonForm();
                    setLessonNotice(null);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#E5E0D8] bg-white px-3 py-2 text-xs font-semibold text-[#57534E] hover:text-[#1C1917] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Hủy sửa</span>
                </button>
              )}
            </div>
          </div>

          {/* Direct JSON Paste Box (ideal for iOS/iPhone clipboard) */}
          <div className="mt-4 rounded-xl border border-[#E5E0D8] bg-[#FAF9F6] p-3.5">
            <label
              htmlFor="raw-json-paste"
              className="block text-xs font-semibold text-[#1C1917]"
            >
              Dán mã JSON trực tiếp
            </label>
            <p className="mt-0.5 text-[11px] text-[#57534E]">
              Dán trực tiếp đoạn mã JSON bài học từ bộ nhớ tạm (không cần lưu ra tệp) rồi bấm nạp.
            </p>
            <textarea
              id="raw-json-paste"
              rows={3}
              value={rawJsonInput}
              onChange={(e) => setRawJsonInput(e.target.value)}
              placeholder='{"title": "Bài 1...", "hsk_level": 1, "summary": "...", "content": "...", "vocabulary": [...]}'
              className="mt-2 w-full rounded-lg border border-[#E5E0D8] bg-white p-2.5 font-mono text-xs text-[#1C1917]"
            />
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                onClick={handleImportPastedJson}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E5E0D8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#F3F1EC] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileJson className="h-3.5 w-3.5 text-[#B91C1C]" />
                <span>Nạp dữ liệu vào form</span>
              </button>
            </div>
          </div>

          {editingLessonId && (
            <div className="mt-4 rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3.5 py-2.5 text-xs text-[#1C1917]">
              Đang chỉnh sửa bài học: <strong className="font-semibold">{title || slug}</strong>
            </div>
          )}

          {lessonNotice && (
            <div
              role="status"
              className={`mt-4 rounded-lg border p-3 text-xs font-medium ${
                lessonNotice.type === 'success'
                  ? 'border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E]'
                  : 'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              {lessonNotice.text}
            </div>
          )}

          <form onSubmit={handleSaveLesson} className="mt-5 space-y-4">
            <div>
              <label htmlFor="lesson-title" className="block text-xs font-semibold text-[#1C1917]">
                Tiêu đề bài học
              </label>
              <input
                id="lesson-title"
                type="text"
                required
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Bài 1: Chào hỏi và giới thiệu tên"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3.5 text-sm text-[#1C1917]"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="lesson-slug" className="block text-xs font-semibold text-[#1C1917]">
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
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3.5 font-mono text-xs text-[#1C1917]"
                />
              </div>

              <div>
                <label htmlFor="lesson-hsk" className="block text-xs font-semibold text-[#1C1917]">
                  Cấp độ HSK
                </label>
                <select
                  id="lesson-hsk"
                  value={hskLevel}
                  onChange={(e) => setHskLevel(Number(e.target.value))}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3 text-sm text-[#1C1917]"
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
              <label htmlFor="lesson-summary" className="block text-xs font-semibold text-[#1C1917]">
                Tóm tắt ngắn (SEO Description)
              </label>
              <textarea
                id="lesson-summary"
                rows={2}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Mô tả nội dung chính của bài giảng..."
                className="mt-1.5 w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] p-3 text-sm text-[#1C1917]"
              />
            </div>

            <div>
              <label htmlFor="lesson-md" className="block text-xs font-semibold text-[#1C1917]">
                Nội dung bài giảng (Markdown)
              </label>
              <textarea
                id="lesson-md"
                rows={6}
                required
                value={contentMarkdown}
                onChange={(e) => setContentMarkdown(e.target.value)}
                placeholder="## Ngữ pháp trọng tâm&#10;..."
                className="mt-1.5 w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] p-3 font-mono text-xs text-[#1C1917]"
              />
            </div>

            {/* Vocab List Builder with Per-Word Image & Audio Upload to vocab-media */}
            <div className="space-y-3 rounded-xl border border-[#E5E0D8] bg-[#FAF9F6] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-[#1C1917]">
                    Bảng từ vựng (vocab_list · {vocabList.length} dòng)
                  </span>
                  <p className="text-[11px] text-[#57534E]">
                    Tải ảnh (JPG/PNG/WebP) và âm thanh (MP3/WAV/M4A) trực tiếp lên bucket{' '}
                    <code className="font-mono">vocab-media</code>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddVocabRow}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E5E0D8] bg-white px-3 text-xs font-semibold text-[#1C1917] hover:bg-[#F3F1EC] cursor-pointer"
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
                      className="space-y-2.5 rounded-xl border border-[#E5E0D8] bg-white p-3"
                    >
                      <div className="grid grid-cols-12 items-center gap-2">
                        <input
                          type="text"
                          value={row.hanzi}
                          onChange={(e) => handleVocabChange(idx, 'hanzi', e.target.value)}
                          placeholder="你好"
                          aria-label={`Chữ Hán dòng ${idx + 1}`}
                          className="col-span-3 min-h-[40px] rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-2.5 font-hanzi text-sm"
                        />
                        <input
                          type="text"
                          value={row.pinyin}
                          onChange={(e) => handleVocabChange(idx, 'pinyin', e.target.value)}
                          placeholder="nǐ hǎo"
                          aria-label={`Pinyin dòng ${idx + 1}`}
                          className="col-span-4 min-h-[40px] rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-2.5 text-xs"
                        />
                        <input
                          type="text"
                          value={row.meaning}
                          onChange={(e) => handleVocabChange(idx, 'meaning', e.target.value)}
                          placeholder="Xin chào"
                          aria-label={`Nghĩa dòng ${idx + 1}`}
                          className="col-span-4 min-h-[40px] rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-2.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveVocabRow(idx)}
                          aria-label={`Xóa dòng ${idx + 1}`}
                          className="col-span-1 flex h-10 items-center justify-center rounded-lg text-[#57534E] hover:bg-[#FAF9F6] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      {/* Image & Audio Media Controls */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0D8] pt-2.5">
                        {/* Image Upload / Preview / Clear */}
                        <div className="flex flex-wrap items-center gap-2">
                          {safeImgPreview && (
                            <img
                              src={safeImgPreview}
                              alt={`Xem trước ${row.hanzi || 'từ vựng'}`}
                              referrerPolicy="no-referrer"
                              className="h-9 w-9 rounded-lg border border-[#E5E0D8] object-cover shrink-0"
                            />
                          )}

                          <label className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F3F1EC] cursor-pointer">
                            <ImageIcon className="h-3.5 w-3.5 text-[#57534E]" />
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
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E5E0D8] px-2.5 py-1 text-xs font-medium text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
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
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#0F766E]/30 bg-[#F0FDFA] px-2.5 py-1 text-xs font-medium text-[#0F766E] hover:bg-[#CCFBF1] cursor-pointer"
                            >
                              <Play className="h-3 w-3" />
                              <span>Nghe thử</span>
                            </button>
                          )}

                          <label className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F3F1EC] cursor-pointer">
                            <Volume2 className="h-3.5 w-3.5 text-[#57534E]" />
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
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E5E0D8] px-2.5 py-1 text-xs font-medium text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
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

              <div className="border-t border-[#E5E0D8] pt-3">
                <label htmlFor="bulk-vocab" className="block text-[11px] font-medium text-[#57534E]">
                  Nhập nhanh nhiều dòng (định dạng: Chữ Hán | Pinyin | Nghĩa)
                </label>
                <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                  <textarea
                    id="bulk-vocab"
                    rows={2}
                    value={bulkVocabText}
                    onChange={(e) => setBulkVocabText(e.target.value)}
                    placeholder="谢谢 | xièxie | Cảm ơn"
                    className="flex-1 rounded-lg border border-[#E5E0D8] bg-white p-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleImportBulkVocab}
                    className="min-h-[40px] rounded-lg border border-[#E5E0D8] bg-white px-3 text-xs font-semibold text-[#1C1917] hover:bg-[#F3F1EC] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Chèn vào bảng
                  </button>
                </div>
              </div>
            </div>

            <label className="flex min-h-[40px] items-center gap-2.5 text-sm text-[#1C1917] cursor-pointer">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 accent-[#B91C1C]"
              />
              <span>Xuất bản công khai ngay (is_published = true)</span>
            </label>

            <button
              type="submit"
              disabled={savingLesson}
              className="min-h-[44px] w-full rounded-lg bg-[#B91C1C] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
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
          <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6">
            <h2 className="font-display text-xl font-bold text-[#1C1917]">
              Tải tài liệu lên bucket tai-lieu
            </h2>
            <p className="mt-1 text-xs text-[#57534E]">
              Tải lên file PDF hoặc MP3 và tự động ghi dữ liệu vào bảng documents.
            </p>

            {docNotice && (
              <div
                role="status"
                className={`mt-4 rounded-lg border p-3 text-xs font-medium ${
                  docNotice.type === 'success'
                    ? 'border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E]'
                    : 'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#991B1B]'
                }`}
              >
                {docNotice.text}
              </div>
            )}

            <form onSubmit={handleUploadDocument} className="mt-5 space-y-4">
              <div>
                <label htmlFor="doc-title" className="block text-xs font-semibold text-[#1C1917]">
                  Tên tài liệu
                </label>
                <input
                  id="doc-title"
                  type="text"
                  required
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Giáo trình HSK 1 – Tập viết chữ Hán"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3.5 text-sm text-[#1C1917]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="doc-hsk" className="block text-xs font-semibold text-[#1C1917]">
                    Cấp độ HSK
                  </label>
                  <select
                    id="doc-hsk"
                    value={docHskLevel}
                    onChange={(e) => setDocHskLevel(Number(e.target.value))}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3 text-sm text-[#1C1917]"
                  >
                    {HSK_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {formatHskOptionLabel(lvl)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="doc-file" className="block text-xs font-semibold text-[#1C1917]">
                    Chọn file (PDF / MP3)
                  </label>
                  <input
                    id="doc-file"
                    type="file"
                    accept=".pdf,.mp3,application/pdf,audio/mpeg"
                    required
                    onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                    className="mt-1.5 block min-h-[44px] w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] p-2 text-xs text-[#1C1917]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="doc-desc" className="block text-xs font-semibold text-[#1C1917]">
                  Mô tả tài liệu
                </label>
                <textarea
                  id="doc-desc"
                  rows={2}
                  value={docDescription}
                  onChange={(e) => setDocDescription(e.target.value)}
                  placeholder="Ghi chú nội dung file PDF hoặc bài nghe MP3..."
                  className="mt-1.5 w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] p-3 text-sm text-[#1C1917]"
                />
              </div>

              <label className="flex min-h-[40px] items-center gap-2.5 text-sm text-[#1C1917] cursor-pointer">
                <input
                  type="checkbox"
                  checked={requiresLogin}
                  onChange={(e) => setRequiresLogin(e.target.checked)}
                  className="h-4 w-4 accent-[#B91C1C]"
                />
                <span>Yêu cầu đăng nhập để tải (requires_login = true)</span>
              </label>

              <button
                type="submit"
                disabled={uploadingDoc}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#1C1917] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1C1917]/90 disabled:opacity-50 cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                <span>{uploadingDoc ? 'Đang tải lên...' : 'Tải lên & Lưu tài liệu'}</span>
              </button>
            </form>
          </section>

          {/* Quick Inventory List with Direct Edit Button */}
          <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6">
            <h3 className="font-display text-base font-bold text-[#1C1917]">
              Dữ liệu hiện có
            </h3>

            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs font-semibold text-[#57534E]">
                  Danh sách bài học ({recentLessons.length})
                </p>
                <ul className="mt-2 max-h-80 divide-y divide-[#E5E0D8] overflow-y-auto text-sm">
                  {recentLessons.map((item) => {
                    const isEditingThis = editingLessonId === item.id;
                    return (
                      <li
                        key={item.id}
                        className={`flex items-center justify-between gap-3 py-2.5 ${
                          isEditingThis ? 'bg-[#FAF9F6] px-2 -mx-2 rounded-lg' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[#1C1917]">{item.title}</p>
                          <p className="text-xs text-[#57534E]">
                            {formatHskLabel(item.hsk_level)} ·{' '}
                            {normalizeVocabList(item.vocab_list).length} từ ·{' '}
                            {item.is_published ? 'Đã xuất bản' : 'Bản nháp'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartEditLesson(item)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E5E0D8] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1917] hover:bg-[#F3F1EC] cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Sửa</span>
                          </button>
                          {item.is_published && (
                            <Link
                              href={`/bai-hoc/${item.slug}`}
                              className="inline-flex min-h-[36px] items-center px-2 text-xs font-semibold text-[#B91C1C] hover:underline whitespace-nowrap"
                            >
                              Xem
                            </Link>
                          )}
                        </div>
                      </li>
                    );
                  })}
                  {recentLessons.length === 0 && (
                    <li className="py-2 text-xs text-[#57534E]">Chưa có bài học nào.</li>
                  )}
                </ul>
              </div>

              <div className="border-t border-[#E5E0D8] pt-4">
                <p className="text-xs font-semibold text-[#57534E]">
                  Tài liệu gần đây ({recentDocs.length})
                </p>
                <ul className="mt-2 max-h-60 divide-y divide-[#E5E0D8] overflow-y-auto text-sm">
                  {recentDocs.map((doc) => (
                    <li key={doc.id} className="flex items-center justify-between gap-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#1C1917]">{doc.title}</p>
                        <p className="text-xs text-[#57534E]">
                          {formatHskLabel(doc.hsk_level)} · {doc.file_type.toUpperCase()}
                        </p>
                      </div>
                      <Link
                        href="/tai-lieu"
                        className="text-xs font-semibold text-[#B91C1C] hover:underline whitespace-nowrap shrink-0"
                      >
                        Kho tài liệu
                      </Link>
                    </li>
                  ))}
                  {recentDocs.length === 0 && (
                    <li className="py-2 text-xs text-[#57534E]">Chưa có tài liệu nào.</li>
                  )}
                </ul>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
