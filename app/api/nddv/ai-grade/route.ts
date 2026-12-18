import { NextResponse } from 'next/server';
import { Type } from '@google/genai';
import {
  createGeminiServerClient,
  extractJsonFromModelText,
  getRotatedGeminiKeys,
  isRetryableGeminiError,
} from '@/lib/geminiServer';
import {
  authenticateBearerUser,
  isMissingTableError,
  verifyUserUnlockedNddvLevels,
} from '@/lib/paymentServer';
import { getTodayQuotaDateKey } from '@/lib/nddvData';
import { NDDV_DAILY_AI_LIMIT } from '@/lib/nddvPricing';

export const runtime = 'nodejs';

interface GradeResultPayload {
  isCorrect: boolean;
  score: number;
  feedback: string;
  naturalSuggestion: string;
}

async function runGeminiTranslationGrade(params: {
  direction: 'zh_to_vi' | 'vi_to_zh';
  sourceText: string;
  referenceText: string;
  userAnswer: string;
  hskLevel: 1 | 2 | 3;
}): Promise<GradeResultPayload> {
  const keys = getRotatedGeminiKeys();
  if (keys.length === 0) {
    throw new Error('Máy chủ chưa cấu hình GEMINI_API_KEY để chấm dịch chuyên sâu.');
  }

  const systemInstruction =
    params.direction === 'zh_to_vi'
      ? `Bạn là giảng viên tiếng Trung chuẩn Bắc Kinh tại Hán Ngữ Studio.
Hãy chấm bản dịch Trung → Việt của học viên (trình độ HSK ${params.hskLevel} chuẩn 3.0).
Đánh giá trung thực theo ý nghĩa, sắc thái lịch sự/khẩu ngữ tiếng Việt tự nhiên.
Trả về JSON thuần gồm: isCorrect (boolean, true nếu score >= 70), score (0-100), feedback (1-2 câu ngắn gọn tiếng Việt chỉ ra điểm đúng hoặc lệch sắc thái), naturalSuggestion (1 câu dịch Việt tự nhiên nhất).`
      : `Bạn là giảng viên tiếng Trung chuẩn Bắc Kinh tại Hán Ngữ Studio.
Hãy chấm câu dịch Việt → Trung của học viên (trình độ HSK ${params.hskLevel} chuẩn 3.0).
Soi kỹ bẫy dịch thẳng từng chữ từ tiếng Việt (vd thừa 是 trước tính từ, sai trật tự thời gian/địa điểm, sai lượng từ, nhầm 二/两, nhầm 适合/合适).
Trả về JSON thuần gồm: isCorrect (boolean, true nếu score >= 70), score (0-100), feedback (1-2 câu ngắn gọn tiếng Việt chỉ đúng lỗi ngữ pháp hoặc bẫy dịch Việt), naturalSuggestion (câu tiếng Trung giản thể tự nhiên kèm Pinyin trong ngoặc).`;

  const userPrompt =
    params.direction === 'zh_to_vi'
      ? `Câu gốc tiếng Trung: "${params.sourceText}"
Nghĩa tham khảo chuẩn: "${params.referenceText}"
Bản dịch của học viên: "${params.userAnswer}"`
      : `Câu tiếng Việt cần dịch: "${params.sourceText}"
Câu tiếng Trung tham khảo: "${params.referenceText}"
Câu học viên viết: "${params.userAnswer}"`;

  const jsonSchemaObj = {
    type: 'object',
    properties: {
      isCorrect: { type: 'boolean' },
      score: { type: 'number' },
      feedback: { type: 'string' },
      naturalSuggestion: { type: 'string' },
    },
    required: ['isCorrect', 'score', 'feedback', 'naturalSuggestion'],
  };

  let lastError: unknown = null;

  for (const apiKey of keys) {
    const ai = createGeminiServerClient(apiKey);

    for (const model of ['gemini-2.5-flash', 'gemini-2.5-flash-lite'] as const) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents: userPrompt,
          config: {
            systemInstruction,
            temperature: 0.2,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                isCorrect: { type: Type.BOOLEAN },
                score: { type: Type.NUMBER },
                feedback: { type: Type.STRING },
                naturalSuggestion: { type: Type.STRING },
              },
              required: ['isCorrect', 'score', 'feedback', 'naturalSuggestion'],
            },
          },
        });
        const text = typeof res.text === 'string' ? res.text.trim() : '';
        if (text) {
          const parsed = extractJsonFromModelText(text);
          const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0)));
          return {
            isCorrect: Boolean(parsed.isCorrect) || score >= 70,
            score,
            feedback: String(parsed.feedback ?? '').trim() || 'Đã chấm xong câu dịch của bạn.',
            naturalSuggestion:
              String(parsed.naturalSuggestion ?? '').trim() || params.referenceText,
          };
        }
      } catch (err) {
        lastError = err;
        if (!isRetryableGeminiError(err)) {
          console.warn('[api/nddv/ai-grade] warning:', err);
        }
      }
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: userPrompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: jsonSchemaObj,
        } as unknown as Record<string, unknown>,
        store: false,
      });
      const out = typeof interaction.output_text === 'string' ? interaction.output_text.trim() : '';
      if (out) {
        const parsed = extractJsonFromModelText(out);
        const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0)));
        return {
          isCorrect: Boolean(parsed.isCorrect) || score >= 70,
          score,
          feedback: String(parsed.feedback ?? '').trim() || 'Đã chấm xong câu dịch của bạn.',
          naturalSuggestion:
            String(parsed.naturalSuggestion ?? '').trim() || params.referenceText,
        };
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError ?? new Error('Gia sư AI tạm bận, vui lòng thử lại sau vài giây.');
}

export async function POST(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, error: auth.errorMessage ?? 'Vui lòng đăng nhập để dùng chấm dịch AI.' },
      { status: auth.errorStatus }
    );
  }

  const access = await verifyUserUnlockedNddvLevels(
    auth.dbClient,
    auth.user.id,
    auth.isAdmin
  );
  if (!access.hasAnyVip) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'Nút chấm sắc thái dịch bằng AI dành cho tài khoản VIP trọn đời & Admin. Bạn vẫn có thể chấm nhanh 0đ miễn phí ngay tại bài.',
      },
      { status: 403 }
    );
  }

  let body: {
    direction?: unknown;
    sourceText?: unknown;
    referenceText?: unknown;
    userAnswer?: unknown;
    hskLevel?: unknown;
  } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: 'Dữ liệu gửi lên không hợp lệ.' }, { status: 400 });
  }

  const direction = body.direction === 'vi_to_zh' ? 'vi_to_zh' : 'zh_to_vi';
  const sourceText = String(body.sourceText ?? '').trim().slice(0, 300);
  const referenceText = String(body.referenceText ?? '').trim().slice(0, 300);
  const userAnswer = String(body.userAnswer ?? '').trim().slice(0, 300);
  const rawLevel = Number(body.hskLevel ?? 1);
  const hskLevel: 1 | 2 | 3 = rawLevel === 2 ? 2 : rawLevel === 3 ? 3 : 1;

  if (!sourceText || !userAnswer) {
    return NextResponse.json(
      { ok: false, error: 'Vui lòng nhập câu dịch của bạn trước khi nhờ AI chấm.' },
      { status: 400 }
    );
  }

  // Enforce soft 20 AI calls/day quota in user_nddv_mastery (Admin exempt from hard block? Keep tracked cleanly)
  const today = getTodayQuotaDateKey();
  let currentUsed = 0;
  let masteryTableReady = false;
  try {
    const { data: mRow, error: mErr } = await auth.dbClient
      .from('user_nddv_mastery')
      .select('ai_quota_date, ai_quota_used')
      .eq('user_id', auth.user.id)
      .maybeSingle();
    if (!mErr) {
      masteryTableReady = true;
      if (mRow && String(mRow.ai_quota_date ?? '') === today) {
        currentUsed = Math.max(0, Number(mRow.ai_quota_used ?? 0) || 0);
      }
    } else if (!isMissingTableError(mErr)) {
      console.warn('[api/nddv/ai-grade] quota read warning:', mErr.message);
    }
  } catch {
    // non-fatal
  }

  if (!auth.isAdmin && currentUsed >= NDDV_DAILY_AI_LIMIT) {
    return NextResponse.json(
      {
        ok: false,
        quotaExceeded: true,
        quotaUsed: currentUsed,
        quotaRemaining: 0,
        quotaLimit: NDDV_DAILY_AI_LIMIT,
        error: `Bạn đã dùng hết ${NDDV_DAILY_AI_LIMIT} lượt chấm AI chuyên sâu hôm nay. Bạn vẫn luyện tiếp không giới hạn bằng bộ chấm 0đ tức thì nhé!`,
      },
      { status: 429 }
    );
  }

  try {
    const graded = await runGeminiTranslationGrade({
      direction,
      sourceText,
      referenceText,
      userAnswer,
      hskLevel,
    });

    const nextUsed = currentUsed + 1;
    if (masteryTableReady) {
      await auth.dbClient.from('user_nddv_mastery').upsert(
        {
          user_id: auth.user.id,
          ai_quota_date: today,
          ai_quota_used: nextUsed,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
    }

    return NextResponse.json({
      ok: true,
      ...graded,
      quotaUsed: nextUsed,
      quotaRemaining: Math.max(0, NDDV_DAILY_AI_LIMIT - nextUsed),
      quotaLimit: NDDV_DAILY_AI_LIMIT,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Không thể kết nối gia sư AI lúc này. Bạn có thể chấm nhanh 0đ trước.',
      },
      { status: 503 }
    );
  }
}
