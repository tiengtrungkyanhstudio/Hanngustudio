import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import {
  HSK1_SKILL_META,
  HSK1_SKILL_ORDER,
  buildEmptySkillStats,
  normalizeLearningAnalyticsRecord,
  normalizeSkillStats,
} from '@/lib/hsk1Analytics';
import {
  authenticateBearerUser,
  isMissingTableError,
  verifyUserHasHsk1BundleAccess,
} from '@/lib/paymentServer';

export const runtime = 'nodejs';

let aiFeedbackKeyCursor = 0;

interface WrongExamItemInput {
  prompt: string;
  correctAnswer: string;
  userAnswer: string;
}

function getRotatedGeminiKeys(): string[] {
  const multiRaw = process.env.GEMINI_API_KEYS?.trim() ?? '';
  const singleRaw = process.env.GEMINI_API_KEY?.trim() ?? '';
  const multi = multiRaw
    .split(/[\n,;]+/)
    .map((k) => k.trim())
    .filter(Boolean);
  const unique = Array.from(new Set([...multi, ...(singleRaw ? [singleRaw] : [])]));
  if (unique.length <= 1) return unique;

  const startIdx = aiFeedbackKeyCursor % unique.length;
  aiFeedbackKeyCursor = (aiFeedbackKeyCursor + 1) % unique.length;
  return [...unique.slice(startIdx), ...unique.slice(0, startIdx)];
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('quota') ||
    msg.includes('timeout') ||
    msg.includes('fetch failed') ||
    msg.includes('500') ||
    msg.includes('502') ||
    msg.includes('504') ||
    msg.includes('404') ||
    msg.includes('not found')
  );
}

async function generateTutorFeedbackWithFallback(
  keys: string[],
  systemInstruction: string,
  userPrompt: string
): Promise<string> {
  let lastError: unknown = null;

  for (const apiKey of keys) {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    // 1. Primary call via Interactions API (gemini-4-hydrogen)
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: userPrompt,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });
      const out = typeof interaction.output_text === 'string' ? interaction.output_text.trim() : '';
      if (out) return out;
    } catch (err) {
      lastError = err;
      if (!isRetryableError(err)) throw err;
    }

    // 2. Fallback models via standard generateContent
    for (const fallbackModel of ['gemini-2.5-flash-lite', 'gemini-2.5-flash'] as const) {
      try {
        const res = await ai.models.generateContent({
          model: fallbackModel,
          contents: userPrompt,
          config: {
            systemInstruction,
            temperature: 0.45,
            maxOutputTokens: 360,
          },
        });
        const text = typeof res.text === 'string' ? res.text.trim() : '';
        if (text) return text;
      } catch (err) {
        lastError = err;
        if (!isRetryableError(err)) throw err;
      }
    }
  }

  throw lastError ?? new Error('Không thể kết nối Gia sư AI lúc này.');
}

export async function POST(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, error: auth.errorMessage ?? 'Vui lòng đăng nhập.' },
      { status: auth.errorStatus }
    );
  }

  const access = await verifyUserHasHsk1BundleAccess(
    auth.dbClient,
    auth.user.id,
    auth.isAdmin
  );
  if (access.error) {
    return NextResponse.json({ ok: false, error: access.error }, { status: 500 });
  }
  if (!access.owned) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Nhận xét Gia sư AI sau đề thi thử chỉ dành cho học viên sở hữu Trọn Bộ HSK 1 (3.0).',
      },
      { status: 403 }
    );
  }

  let body: {
    examTitle?: unknown;
    score?: unknown;
    totalQuestions?: unknown;
    percent?: unknown;
    wrongItems?: unknown;
    skillStats?: unknown;
  } = {};

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: 'Dữ liệu đề thi không hợp lệ.' }, { status: 400 });
  }

  const examTitle =
    typeof body.examTitle === 'string' && body.examTitle.trim()
      ? body.examTitle.trim().slice(0, 120)
      : 'Đề thi thử HSK 1 (Chuẩn 3.0)';
  const totalQuestions = Math.max(1, Math.min(100, Math.floor(Number(body.totalQuestions) || 10)));
  const score = Math.max(0, Math.min(totalQuestions, Math.floor(Number(body.score) || 0)));
  const percent = Math.max(
    0,
    Math.min(100, Math.round(Number(body.percent) || (score / totalQuestions) * 100))
  );

  const wrongItems: WrongExamItemInput[] = Array.isArray(body.wrongItems)
    ? body.wrongItems
        .slice(0, 5)
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) => ({
          prompt: String(item.prompt ?? '').trim().slice(0, 140),
          correctAnswer: String(item.correctAnswer ?? '').trim().slice(0, 80),
          userAnswer: String(item.userAnswer ?? '').trim().slice(0, 80),
        }))
        .filter((item) => item.prompt.length > 0)
    : [];

  const parsedSkillStats = normalizeSkillStats(body.skillStats);
  const skillSummaryLines = HSK1_SKILL_ORDER.map((id) => {
    const entry = parsedSkillStats[id];
    const pct = entry.total > 0 ? `${Math.round((entry.correct / entry.total) * 100)}%` : 'chưa làm';
    return `- ${HSK1_SKILL_META[id].label}: ${entry.correct}/${entry.total} (${pct})`;
  }).join('\n');

  const wrongSummary =
    wrongItems.length > 0
      ? wrongItems
          .map(
            (w, idx) =>
              `${idx + 1}. Câu: "${w.prompt}" | Bạn chọn: "${w.userAnswer || 'Chưa trả lời'}" | Đáp án chuẩn: "${w.correctAnswer}"`
          )
          .join('\n')
      : 'Không có câu sai nào trong bài thi này — đạt điểm tối đa!';

  const keys = getRotatedGeminiKeys();
  if (keys.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ để tạo nhận xét Gia sư AI.',
      },
      { status: 503 }
    );
  }

  const systemInstruction = `Bạn là Gia sư tiếng Trung chuyên luyện thi HSK 1 (Chuẩn HSK 3.0) của Hán Ngữ Studio.
Hãy viết nhận xét tổng kết BẰNG TIẾNG VIỆT đúng 3 đến 4 câu ngắn gọn, ấm áp, chuyên môn cao (không dùng markdown tiêu đề, không dùng dấu hoa thị ** rườm rà, tối đa 95 từ):
- Câu 1: Khen ngợi cụ thể điểm mạnh hoặc nỗ lực của học viên dựa trên điểm số và bảng kỹ năng.
- Câu 2: Chỉ ra đúng 1 lỗi sai hoặc kỹ năng cụ thể cần khắc phục nhất từ các câu sai vừa làm.
- Câu 3-4: Đưa ra mục tiêu điểm cụ thể cho lần thi thử kế tiếp và gợi ý ôn ngắn gọn (nhấn mạnh Cẩm nang E-book hoặc Sổ tay lỗi sai).`;

  const userPrompt = `Học viên vừa nộp bài: ${examTitle}
Kết quả: ${score}/${totalQuestions} câu (${percent}%).
Thống kê tích lũy 4 chuyên đề:
${skillSummaryLines}

Các câu vừa làm sai/bỏ trống:
${wrongSummary}`;

  let feedbackText = '';
  try {
    feedbackText = await generateTutorFeedbackWithFallback(
      keys,
      systemInstruction,
      userPrompt
    );
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Gia sư AI tạm bận, vui lòng thử lại sau ít phút.';
    return NextResponse.json({ ok: false, error: msg }, { status: 503 });
  }

  const generatedAt = new Date().toISOString();

  // Save last_ai_feedback into user_learning_analytics
  try {
    const { data: existingRow, error: fetchErr } = await auth.dbClient
      .from('user_learning_analytics')
      .select('*')
      .eq('user_id', auth.user.id)
      .maybeSingle();

    if (!fetchErr || !isMissingTableError(fetchErr)) {
      const current = normalizeLearningAnalyticsRecord(
        (existingRow as Record<string, unknown> | null) ?? null
      );
      await auth.dbClient.from('user_learning_analytics').upsert(
        {
          user_id: auth.user.id,
          skill_stats: existingRow ? current.skill_stats : buildEmptySkillStats(),
          wrong_question_ids: current.wrong_question_ids,
          last_ai_feedback: feedbackText,
          last_ai_feedback_at: generatedAt,
          foundation_level: current.foundation_level,
          selected_contexts: current.selected_contexts,
          custom_context_goal: current.custom_context_goal,
          context_progress: current.context_progress,
          updated_at: generatedAt,
        },
        { onConflict: 'user_id' }
      );
    }
  } catch {
    // Still return feedback even if DB persistence had a transient issue
  }

  return NextResponse.json({
    ok: true,
    feedback: feedbackText,
    generatedAt,
  });
}
