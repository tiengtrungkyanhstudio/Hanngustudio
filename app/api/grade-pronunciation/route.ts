import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { analyzeHanziSequence, getToneMarkedPinyin } from '@/lib/pronunciationGrader';

export const runtime = 'nodejs';

const MAX_BASE64_BYTES = 12 * 1024 * 1024; // ~9 MB raw audio max
const PRIMARY_AUDIO_MODEL = 'gemini-2.5-flash';
const FALLBACK_AUDIO_MODEL = 'gemini-4-hydrogen';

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

function isModelNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return msg.includes('404') || msg.includes('not_found') || msg.includes('not found');
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildFastModelConfig(
  model: string,
  baseConfig: {
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  }
) {
  if (model === PRIMARY_AUDIO_MODEL) {
    return {
      ...baseConfig,
      temperature: 0.1,
      thinkingConfig: { thinkingBudget: 0 },
      responseMimeType: 'application/json',
    };
  }
  return {
    ...baseConfig,
    thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    responseMimeType: 'application/json',
  };
}

async function generateWithFallbackModel(
  ai: GoogleGenAI,
  buildParams: (model: string) => Parameters<typeof ai.models.generateContent>[0]
) {
  try {
    return await ai.models.generateContent(buildParams(PRIMARY_AUDIO_MODEL));
  } catch (err) {
    if (isModelNotFoundError(err)) {
      return await ai.models.generateContent(buildParams(FALLBACK_AUDIO_MODEL));
    }
    throw err;
  }
}

export async function POST(req: NextRequest) {
  const ai = createGeminiClient();
  if (!ai) {
    return NextResponse.json(
      { error: 'Thiếu biến môi trường GEMINI_API_KEY trên máy chủ để chấm phát âm AI.' },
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
      const response = await generateWithFallbackModel(ai, (model) => ({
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
    const expectedSummary = expectedTokens
      .map((t) => `${t.char}(${t.pinyin})`)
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

    const response = await generateWithFallbackModel(ai, (model) => ({
      model,
      contents:
        mode === 'grade_text'
          ? [
              `Câu mẫu: "${targetSentence}" (${expectedSummary}).`,
              `Người học đọc thành: "${spokenInputText}".`,
              'Chấm điểm phát âm nhanh từng chữ trong charResults (status: "correct"|"tone_error"|"wrong", tip <= 10 từ tiếng Việt) và feedback tối đa 1-2 câu tiếng Việt ngắn gọn.',
            ].join('\n')
          : {
              parts: [
                audioPart,
                {
                  text: [
                    `Nghe giọng đọc mẫu: "${targetSentence}" (${expectedSummary}).`,
                    'Chấm thanh mẫu, vận mẫu, thanh điệu từng chữ vào charResults (status: "correct"|"tone_error"|"wrong", tip <= 10 từ tiếng Việt).',
                    'Nếu im lặng: spokenText="", score=0. Giới hạn feedback tối đa 1-2 câu tiếng Việt ngắn gọn.',
                  ].join('\n'),
                },
              ],
            },
      config: buildFastModelConfig(model, {
        systemInstruction:
          'Giám khảo tiếng Trung Bắc Kinh. Chấm phát âm ngắn gọn, chính xác, chỉ trả JSON hợp lệ.',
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
    const errMsg = err instanceof Error ? err.message : 'Lỗi không xác định khi gọi Gemini AI.';
    console.error('Gemini pronunciation grading error:', errMsg);
    return NextResponse.json(
      {
        error: `Lỗi kết nối Gemini API khi phân tích âm thanh (${errMsg}).`,
      },
      { status: 502 }
    );
  }
}
