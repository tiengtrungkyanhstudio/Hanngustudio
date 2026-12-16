import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  analyzeHanziSequence,
  getNumberedTonePinyin,
  getToneMarkedPinyin,
} from '@/lib/pronunciationGrader';

export const runtime = 'nodejs';

const MAX_BASE64_BYTES = 12 * 1024 * 1024; // ~9 MB raw audio max
const MODEL_PRIORITY_LIST = [
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
] as const;

const FRIENDLY_BUSY_ERROR =
  'Máy chủ AI đang hơi đông người dùng một chút, bạn đợi 3 giây rồi bấm Đọc lại câu này nhé!';

let keyRotationCursor = 0;

export type GeminiCharStatus = 'correct' | 'tone_error' | 'wrong';

export interface GeminiCharResultItem {
  char: string;
  pinyin: string;
  status: GeminiCharStatus;
  tip: string;
}

export interface GeminiPronunciationGradePayload {
  spokenText: string;
  score: number;
  charResults: GeminiCharResultItem[];
  feedback: string;
}

function normalizeAudioMimeType(rawMime: unknown): string {
  if (typeof rawMime !== 'string' || !rawMime.trim()) {
    return 'audio/mp4';
  }
  const base = rawMime.split(';')[0]?.trim().toLowerCase() ?? 'audio/mp4';
  if (base === 'audio/x-m4a' || base === 'audio/m4a' || base === 'video/mp4') {
    return 'audio/mp4';
  }
  if (base.startsWith('audio/')) {
    return base;
  }
  return 'audio/mp4';
}

function normalizeCharStatus(raw: unknown): GeminiCharStatus {
  const value = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (value === 'correct') return 'correct';
  if (value === 'tone_error' || value === 'near' || value === 'tone') return 'tone_error';
  return 'wrong';
}

function getRotatedGeminiApiKeys(): string[] {
  const multiRaw = process.env.GEMINI_API_KEYS?.trim() ?? '';
  const singleRaw = process.env.GEMINI_API_KEY?.trim() ?? '';

  const parsedMulti = multiRaw
    .split(/[\n,;]+/)
    .map((k) => k.trim())
    .filter(Boolean);

  const uniqueKeys = Array.from(
    new Set([...parsedMulti, ...(singleRaw ? [singleRaw] : [])])
  );

  if (uniqueKeys.length <= 1) {
    return uniqueKeys;
  }

  const startIdx = keyRotationCursor % uniqueKeys.length;
  keyRotationCursor = (keyRotationCursor + 1) % uniqueKeys.length;

  return [...uniqueKeys.slice(startIdx), ...uniqueKeys.slice(0, startIdx)];
}

function createGeminiClientForKey(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isRetryableGeminiError(err: unknown): boolean {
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
    msg.includes('404') ||
    msg.includes('not_found') ||
    msg.includes('not found') ||
    msg.includes('500') ||
    msg.includes('502') ||
    msg.includes('504') ||
    msg.includes('internal') ||
    msg.includes('timeout') ||
    msg.includes('fetch failed') ||
    msg.includes('econnreset') ||
    msg.includes('403') ||
    msg.includes('api_key_invalid') ||
    msg.includes('permission_denied')
  );
}

function buildFastModelConfig(
  model: string,
  baseConfig: {
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  }
) {
  if (model === 'gemini-2.5-flash-lite' || model === 'gemini-2.5-flash') {
    return {
      ...baseConfig,
      temperature: 0.1,
      thinkingConfig: { thinkingBudget: 0 },
      responseMimeType: 'application/json',
    };
  }
  if (model === 'gemini-3.1-flash-lite') {
    return {
      ...baseConfig,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      responseMimeType: 'application/json',
    };
  }
  return {
    ...baseConfig,
    thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    responseMimeType: 'application/json',
  };
}

async function generateWithAutoFallback(
  apiKeys: string[],
  buildParams: (model: string) => Parameters<GoogleGenAI['models']['generateContent']>[0]
) {
  let lastError: unknown = null;

  for (const apiKey of apiKeys) {
    const ai = createGeminiClientForKey(apiKey);
    for (const model of MODEL_PRIORITY_LIST) {
      try {
        return await ai.models.generateContent(buildParams(model));
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`[grade-pronunciation] Model "${model}" fallback triggered: ${msg.slice(0, 140)}`);
        if (!isRetryableGeminiError(err)) {
          throw err;
        }
      }
    }
  }

  throw lastError ?? new Error('All Gemini models and keys failed.');
}

export async function POST(req: NextRequest) {
  const apiKeys = getRotatedGeminiApiKeys();
  if (apiKeys.length === 0) {
    return NextResponse.json(
      { error: 'Thiếu biến môi trường GEMINI_API_KEY hoặc GEMINI_API_KEYS trên máy chủ để chấm phát âm AI.' },
      { status: 500 }
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== 'object') {
      return NextResponse.json({ error: 'Dữ liệu âm thanh không hợp lệ.' }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Không đọc được dữ liệu gửi lên.' }, { status: 400 });
  }

  const mode =
    body.mode === 'transcribe'
      ? 'transcribe'
      : body.mode === 'grade_text'
      ? 'grade_text'
      : 'grade';
  const rawBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
  const cleanBase64 = rawBase64.includes(',') ? rawBase64.split(',').pop() ?? '' : rawBase64;
  const mimeType = normalizeAudioMimeType(body.mimeType);
  const targetSentence =
    typeof body.targetSentence === 'string' ? body.targetSentence.trim().slice(0, 400) : '';
  const rawTargetPinyin =
    typeof body.targetPinyin === 'string' ? body.targetPinyin.trim().slice(0, 600) : '';
  const spokenInputText =
    typeof body.spokenText === 'string' ? body.spokenText.trim().slice(0, 400) : '';

  if (mode !== 'grade_text') {
    if (!cleanBase64 || cleanBase64.length < 16) {
      return NextResponse.json(
        { error: 'Đoạn thu âm quá ngắn hoặc chưa có dữ liệu âm thanh.' },
        { status: 400 }
      );
    }

    if (cleanBase64.length > MAX_BASE64_BYTES) {
      return NextResponse.json(
        { error: 'Đoạn thu âm vượt quá dung lượng cho phép (tối đa khoảng 1 phút).' },
        { status: 413 }
      );
    }
  }

  const audioPart = {
    inlineData: {
      mimeType,
      data: cleanBase64,
    },
  };

  try {
    // Mode 1: Fast free-speak transcription to Simplified Chinese
    if (mode === 'transcribe') {
      const response = await generateWithAutoFallback(apiKeys, (model) => ({
        model,
        contents: {
          parts: [
            audioPart,
            {
              text: 'Nghe đoạn ghi âm tiếng Trung và chép lại chính xác chữ Hán Giản thể vào spokenText. Nếu im lặng hoặc không rõ tiếng, trả về "".',
            },
          ],
        },
        config: buildFastModelConfig(model, {
          systemInstruction: 'Chuyên gia chép lời tiếng Trung Phổ thông (zh-CN). Chỉ trả về JSON.',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              spokenText: { type: Type.STRING },
            },
            required: ['spokenText'],
          },
        }),
      }));

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as { spokenText?: string };
      return NextResponse.json({
        spokenText: typeof parsed.spokenText === 'string' ? parsed.spokenText.trim() : '',
      });
    }

    // Mode 2 (Audio or Fast Text): Pronunciation evaluation against targetSentence
    if (!targetSentence) {
      return NextResponse.json(
        { error: 'Vui lòng chọn hoặc nhập câu mẫu cần chấm phát âm.' },
        { status: 400 }
      );
    }

    if (mode === 'grade_text' && !spokenInputText) {
      return NextResponse.json(
        { error: 'Vui lòng nhập câu tiếng Trung đã đọc để chấm điểm.' },
        { status: 400 }
      );
    }

    const expectedTokens = analyzeHanziSequence(targetSentence);
    const resolvedTargetPinyin = rawTargetPinyin || getNumberedTonePinyin(targetSentence);
    const expectedSummary = expectedTokens
      .map((t) => `${t.char}(${t.pinyin}/${t.numberedPinyin})`)
      .join(' ');

    const gradeSchema = {
      type: Type.OBJECT,
      properties: {
        spokenText: { type: Type.STRING },
        score: { type: Type.INTEGER },
        charResults: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              char: { type: Type.STRING },
              pinyin: { type: Type.STRING },
              status: { type: Type.STRING },
              tip: { type: Type.STRING },
            },
            required: ['char', 'pinyin', 'status', 'tip'],
          },
        },
        feedback: { type: Type.STRING },
      },
      required: ['spokenText', 'score', 'charResults', 'feedback'],
    };

    const response = await generateWithAutoFallback(apiKeys, (model) => ({
      model,
      contents:
        mode === 'grade_text'
          ? [
              `Câu mẫu: "${targetSentence}" (Pinyin thanh số chuẩn: ${resolvedTargetPinyin}; chi tiết: ${expectedSummary}).`,
              `Người học đọc thành: "${spokenInputText}".`,
              'Chấm điểm phát âm từng chữ trong charResults (status: "correct"|"tone_error"|"wrong", tip <= 12 từ tiếng Việt) và feedback tối đa 2 câu tiếng Việt: nêu rõ âm tiết bị lệch và 1 mẹo đặt lưỡi/môi cụ thể.',
            ].join('\n')
          : {
              parts: [
                audioPart,
                {
                  text: [
                    `Nghe giọng đọc mẫu cần đối chiếu: "${targetSentence}".`,
                    `Pinyin chuẩn Bắc Kinh (thanh số 1-4 & khinh thanh 0): ${resolvedTargetPinyin}.`,
                    `Chi tiết từng chữ: ${expectedSummary}.`,
                    'Hãy đánh giá nghiêm ngặt theo 3 tiêu chí ngữ âm Bắc Kinh:',
                    '(1) Cao độ 4 thanh điệu + khinh thanh (so sánh trực tiếp với thanh số 1/2/3/4/0 và biến điệu thanh 3, 一, 不).',
                    '(2) Độ bật hơi (b/p, d/t, g/k, j/q, zh/ch, z/c) và âm uốn lưỡi (zh, ch, sh, r).',
                    '(3) Vận mẫu mũi trước/sau (-n vs -ng) và âm tròn môi (ü).',
                    'Trả charResults cho từng chữ (status: "correct" = Chuẩn, "tone_error" = Cần chỉnh thanh điệu/khẩu hình nhẹ, "wrong" = Sai âm tiết/bỏ sót; tip <= 14 từ tiếng Việt).',
                    'Trong feedback (tối đa 2 câu tiếng Việt): chỉ rõ âm tiết nào lệch thanh/âm gì và đưa 1 mẹo đặt lưỡi hoặc tròn môi/bật hơi cụ thể bằng tiếng Việt để sửa ngay.',
                    'Nếu đoạn ghi âm im lặng hoặc không có tiếng Trung rõ ràng: trả spokenText="", score=0.',
                  ].join('\n'),
                },
              ],
            },
      config: buildFastModelConfig(model, {
        systemInstruction:
          'Giám khảo ngữ âm tiếng Trung chuẩn Bắc Kinh (Putonghua). Phân tích cực kỳ chính xác thanh điệu, bật hơi, uốn lưỡi, vận mẫu mũi; chỉ trả JSON hợp lệ.',
        responseSchema: gradeSchema,
      }),
    }));

    const rawJsonText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawJsonText) as Partial<GeminiPronunciationGradePayload>;

    const spokenText = typeof parsed.spokenText === 'string' ? parsed.spokenText.trim() : '';
    const rawScore = Number(parsed.score);
    const boundedScore = Number.isFinite(rawScore)
      ? Math.max(0, Math.min(100, Math.round(rawScore)))
      : 0;

    if (!spokenText) {
      return NextResponse.json({
        spokenText: '',
        score: 0,
        charResults: [],
        feedback:
          typeof parsed.feedback === 'string' && parsed.feedback.trim()
            ? parsed.feedback.trim()
            : 'Chưa nghe thấy giọng đọc tiếng Trung trong đoạn ghi âm. Bạn hãy nói to, rõ hơn vào micro nhé.',
      } satisfies GeminiPronunciationGradePayload);
    }

    const aiChars = Array.isArray(parsed.charResults) ? parsed.charResults : [];

    // Align returned charResults strictly against targetSentence Hanzi tokens so UI always stays consistent
    const normalizedCharResults: GeminiCharResultItem[] =
      expectedTokens.length > 0
        ? expectedTokens.map((tok, idx) => {
            const matched =
              aiChars[idx] && aiChars[idx]?.char === tok.char
                ? aiChars[idx]
                : aiChars.find((item) => item?.char === tok.char) ?? aiChars[idx];

            const status = normalizeCharStatus(matched?.status);
            const fallbackTip =
              status === 'correct'
                ? `Phát âm chuẩn xác thanh ${tok.tone === 0 ? 'nhẹ' : tok.tone} (${tok.pinyin}).`
                : status === 'tone_error'
                ? `Âm tiết gần đúng nhưng cần giữ chắc thanh ${
                    tok.tone === 0 ? 'nhẹ' : tok.tone
                  } cho chữ "${tok.char}" (${tok.pinyin}).`
                : `Chú ý phát âm rõ âm đầu "${tok.initial || 'mở'}" và vần "${
                    tok.final || tok.pinyin
                  }" của chữ "${tok.char}" (${tok.pinyin}).`;

            return {
              char: tok.char,
              pinyin:
                typeof matched?.pinyin === 'string' && matched.pinyin.trim()
                  ? matched.pinyin.trim()
                  : tok.pinyin || getToneMarkedPinyin(tok.char),
              status,
              tip:
                typeof matched?.tip === 'string' && matched.tip.trim()
                  ? matched.tip.trim()
                  : fallbackTip,
            };
          })
        : aiChars.map((item) => ({
            char: typeof item?.char === 'string' ? item.char : '',
            pinyin: typeof item?.pinyin === 'string' ? item.pinyin : '',
            status: normalizeCharStatus(item?.status),
            tip: typeof item?.tip === 'string' ? item.tip : '',
          }));

    const feedback =
      typeof parsed.feedback === 'string' && parsed.feedback.trim()
        ? parsed.feedback.trim()
        : boundedScore >= 85
        ? 'Rất tốt! Giọng đọc rõ ràng và giữ thanh điệu khá chuẩn xác.'
        : 'Bạn đã hoàn thành lượt đọc, hãy chú ý nghe lại các chữ được đánh dấu màu vàng hổ phách để chỉnh thanh điệu chuẩn hơn nhé.';

    const payload: GeminiPronunciationGradePayload = {
      spokenText,
      score: boundedScore,
      charResults: normalizedCharResults,
      feedback,
    };

    return NextResponse.json(payload);
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Unknown Gemini API error';
    console.error('Gemini pronunciation grading error:', errMsg);
    return NextResponse.json(
      {
        error: FRIENDLY_BUSY_ERROR,
      },
      { status: 503 }
    );
  }
}
