import { HSK1_EBOOK_ROUTE } from '@/lib/digitalProducts';
import {
  HSK1_TOPICS,
  type Hsk1DrillQuestion,
  type Hsk1TopicId,
} from '@/lib/hsk1PremiumData';
import {
  normalizeContextProgress,
  normalizeFoundationLevel,
  normalizeSelectedContexts,
  type ContextProgressMap,
  type FoundationLevelId,
  type PresetVipContextKey,
} from '@/lib/vipContexts';

export interface SkillStatEntry {
  correct: number;
  total: number;
}

export type SkillStatsMap = Record<Hsk1TopicId, SkillStatEntry>;

export interface UserLearningAnalyticsRecord {
  skill_stats: SkillStatsMap;
  wrong_question_ids: string[];
  last_ai_feedback: string;
  last_ai_feedback_at: string | null;
  foundation_level: FoundationLevelId;
  selected_contexts: PresetVipContextKey[];
  custom_context_goal: string;
  context_progress: ContextProgressMap;
  updated_at: string | null;
}

export interface Hsk1SkillMeta {
  id: Hsk1TopicId;
  label: string;
  shortLabel: string;
  ebookHref: string;
  ebookButtonLabel: string;
  lowScoreTip: string;
}

export const HSK1_SKILL_META: Record<Hsk1TopicId, Hsk1SkillMeta> = {
  'vocab-pinyin': {
    id: 'vocab-pinyin',
    label: 'Từ vựng & Thanh điệu',
    shortLabel: 'Từ vựng & Thanh điệu',
    ebookHref: `${HSK1_EBOOK_ROUTE}?chuong=ch2`,
    ebookButtonLabel: 'Mở Bảng 300 Từ Vựng & Bộ Thủ (E-book)',
    lowScoreTip:
      'Ôn lại Chương 2 (300 Từ vựng & Flashcard Bộ thủ) kết hợp chế độ Ẩn Pinyin để thuộc mặt chữ và thanh điệu nhanh hơn.',
  },
  listening: {
    id: 'listening',
    label: 'Nghe hiểu Bắc Kinh',
    shortLabel: 'Nghe hiểu',
    ebookHref: `${HSK1_EBOOK_ROUTE}?chuong=ch1`,
    ebookButtonLabel: 'Mở Chương 1: Lộ trình & Biến điệu (E-book)',
    lowScoreTip:
      'Mở lại Chương 1 để nắm vững quy tắc biến điệu Thanh 3, 不/一 và nghe đối chiếu giọng Bắc Kinh 0.75x.',
  },
  'grammar-builder': {
    id: 'grammar-builder',
    label: 'Ghép từ & Ngữ pháp',
    shortLabel: 'Ngữ pháp',
    ebookHref: `${HSK1_EBOOK_ROUTE}?chuong=ch3`,
    ebookButtonLabel: 'Mở lại 25 Cấu trúc Ngữ pháp 4 Lớp',
    lowScoreTip:
      'Xem lại sơ đồ Công thức khối màu & mục Bẫy dịch sai tiếng Việt trong Chương 3 (25 Cấu trúc Ngữ pháp 4 Lớp).',
  },
  'mock-exams': {
    id: 'mock-exams',
    label: 'Đề thi thử tổng hợp',
    shortLabel: 'Đề thi thử',
    ebookHref: `${HSK1_EBOOK_ROUTE}?chuong=ch3`,
    ebookButtonLabel: 'Tổng ôn Ngữ pháp & Từ vựng cốt lõi (E-book)',
    lowScoreTip:
      'Hệ thống hóa lại các cấu trúc trọng tâm ở Chương 3 và làm lại Sổ tay lỗi sai trước khi bấm giờ thi thử lần kế tiếp.',
  },
};

export const HSK1_SKILL_ORDER: readonly Hsk1TopicId[] = [
  'vocab-pinyin',
  'listening',
  'grammar-builder',
  'mock-exams',
];

export function buildEmptySkillStats(): SkillStatsMap {
  return {
    'vocab-pinyin': { correct: 0, total: 0 },
    listening: { correct: 0, total: 0 },
    'grammar-builder': { correct: 0, total: 0 },
    'mock-exams': { correct: 0, total: 0 },
  };
}

export function normalizeSkillStats(raw: unknown): SkillStatsMap {
  const base = buildEmptySkillStats();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  for (const key of HSK1_SKILL_ORDER) {
    const entry = obj[key];
    if (entry && typeof entry === 'object') {
      const rec = entry as Record<string, unknown>;
      const correct = Math.max(0, Math.floor(Number(rec.correct) || 0));
      const total = Math.max(correct, Math.floor(Number(rec.total) || 0));
      base[key] = { correct, total };
    }
  }
  return base;
}

export interface Hsk1QuestionLookupEntry {
  question: Hsk1DrillQuestion;
  topicId: Hsk1TopicId;
  topicShortTitle: string;
  setTitle: string;
}

export const HSK1_QUESTION_LOOKUP: Record<string, Hsk1QuestionLookupEntry> = (() => {
  const map: Record<string, Hsk1QuestionLookupEntry> = {};
  for (const topic of HSK1_TOPICS) {
    for (const practiceSet of topic.sets) {
      for (const question of practiceSet.questions) {
        map[question.id] = {
          question,
          topicId: topic.id,
          topicShortTitle: topic.shortTitle,
          setTitle: practiceSet.title,
        };
      }
    }
  }
  return map;
})();

export function normalizeWrongQuestionIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed) || !HSK1_QUESTION_LOOKUP[trimmed]) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

export function normalizeLearningAnalyticsRecord(
  row: Record<string, unknown> | null | undefined
): UserLearningAnalyticsRecord {
  if (!row) {
    return {
      skill_stats: buildEmptySkillStats(),
      wrong_question_ids: [],
      last_ai_feedback: '',
      last_ai_feedback_at: null,
      foundation_level: 'zero',
      selected_contexts: [],
      custom_context_goal: '',
      context_progress: {},
      updated_at: null,
    };
  }

  return {
    skill_stats: normalizeSkillStats(row.skill_stats),
    wrong_question_ids: normalizeWrongQuestionIds(row.wrong_question_ids),
    last_ai_feedback:
      typeof row.last_ai_feedback === 'string' ? row.last_ai_feedback.trim() : '',
    last_ai_feedback_at:
      typeof row.last_ai_feedback_at === 'string' ? row.last_ai_feedback_at : null,
    foundation_level: normalizeFoundationLevel(row.foundation_level),
    selected_contexts: normalizeSelectedContexts(row.selected_contexts),
    custom_context_goal:
      typeof row.custom_context_goal === 'string' ? row.custom_context_goal.trim() : '',
    context_progress: normalizeContextProgress(row.context_progress),
    updated_at: typeof row.updated_at === 'string' ? row.updated_at : null,
  };
}

export interface ComputedSkillItem {
  id: Hsk1TopicId;
  meta: Hsk1SkillMeta;
  correct: number;
  total: number;
  accuracy: number | null;
}

export interface SkillDiagnosticsResult {
  items: ComputedSkillItem[];
  practicedCount: number;
  strongest: ComputedSkillItem | null;
  priority: ComputedSkillItem | null;
  actionSummary: string;
  actionHref: string;
  actionButtonLabel: string;
}

export function computeSkillDiagnostics(
  skillStats: SkillStatsMap
): SkillDiagnosticsResult {
  const items: ComputedSkillItem[] = HSK1_SKILL_ORDER.map((id) => {
    const stat = skillStats[id] ?? { correct: 0, total: 0 };
    const accuracy =
      stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : null;
    return {
      id,
      meta: HSK1_SKILL_META[id],
      correct: stat.correct,
      total: stat.total,
      accuracy,
    };
  });

  const practiced = items.filter((item) => item.accuracy !== null);

  if (practiced.length === 0) {
    return {
      items,
      practicedCount: 0,
      strongest: null,
      priority: null,
      actionSummary:
        'Hãy hoàn thành 1 bài luyện tập đầu tiên ở bất kỳ chuyên đề nào — hệ thống sẽ tự động vẽ biểu đồ điểm mạnh & gợi ý chương E-book cần ôn ngay tại đây.',
      actionHref: `${HSK1_EBOOK_ROUTE}?chuong=ch1`,
      actionButtonLabel: 'Bắt đầu đọc Lộ trình Chương 1 (E-book)',
    };
  }

  const sortedDesc = [...practiced].sort((a, b) => {
    const accDiff = (b.accuracy ?? 0) - (a.accuracy ?? 0);
    if (accDiff !== 0) return accDiff;
    return b.total - a.total;
  });

  const sortedAsc = [...practiced].sort((a, b) => {
    const accDiff = (a.accuracy ?? 0) - (b.accuracy ?? 0);
    if (accDiff !== 0) return accDiff;
    return b.total - a.total;
  });

  const strongest = sortedDesc[0] ?? null;
  const priority = sortedAsc[0] ?? null;

  let actionSummary = '';
  let actionHref = `${HSK1_EBOOK_ROUTE}?chuong=ch3`;
  let actionButtonLabel = 'Mở Cẩm Nang Tương Tác';

  if (priority) {
    const pct = priority.accuracy ?? 0;
    actionHref = priority.meta.ebookHref;
    actionButtonLabel = priority.meta.ebookButtonLabel;

    if (priority.id === 'grammar-builder') {
      actionSummary = `Kỹ năng Ngữ pháp đang ở mức ${pct}% — Mở lại 25 Cấu trúc Ngữ pháp 4 Lớp để củng cố phần ghép từ và tránh bẫy dịch tiếng Việt.`;
    } else if (priority.id === 'vocab-pinyin') {
      actionSummary = `Kỹ năng Từ vựng & Thanh điệu đang ở mức ${pct}% — Mở lại Bảng 300 Từ vựng & Bộ thủ Minh họa (kèm chế độ Ẩn Pinyin) để ghi nhớ chắc chắn hơn.`;
    } else if (priority.id === 'listening') {
      actionSummary = `Kỹ năng Nghe hiểu Bắc Kinh đang ở mức ${pct}% — Ôn lại Chương 1 (Biến điệu & Thanh nhẹ) và luyện nghe tốc độ 0.75x.`;
    } else {
      actionSummary = `Điểm Đề thi thử tổng hợp hiện ở mức ${pct}% — ${priority.meta.lowScoreTip}`;
    }
  }

  return {
    items,
    practicedCount: practiced.length,
    strongest,
    priority,
    actionSummary,
    actionHref,
    actionButtonLabel,
  };
}
