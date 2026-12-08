import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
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

  const mode = body.mode === 'transcribe' ? 'transcribe' : 'grade';
  const rawBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
  const cleanBase64 = rawBase64.includes(',') ? rawBase64.split(',').pop() ?? '' : rawBase64;
  const mimeType = normalizeAudioMimeType(body.mimeType);
  const targetSentence =
    typeof body.targetSentence === 'string' ? body.targetSentence.trim().slice(0, 400) : '';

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

  const audioPart = {
    inlineData: {
      mimeType,
      data: cleanBase64,
    },
  };

  try {
    // Mode 1: Free-speak transcription to Simplified Chinese
    if (mode === 'transcribe') {
      const response = await generateWithFallbackModel(ai, (model) => ({
        model,
        contents: {
          parts: [
            audioPart,
            {
              text: [
                'Hãy nghe đoạn ghi âm giọng nói tiếng Trung Quốc (Phổ thông / Bắc Kinh) sau đây.',
                'Chép lại chính xác câu tiếng Trung chữ Hán Giản thể mà người nói đã phát âm.',
                'Nếu hoàn toàn không có tiếng nói hoặc chỉ có tạp âm, hãy trả về chuỗi rỗng "".',
                'Chỉ trả về JSON theo đúng schema.',
              ].join('\n'),
            },
          ],
        },
        config: {
          systemInstruction:
            'Bạn là chuyên gia nhận diện giọng nói tiếng Trung Phổ thông (zh-CN) cho người Việt. Chỉ trả về JSON hợp lệ.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              spokenText: {
                type: Type.STRING,
                description:
                  'Câu chữ Hán Giản thể nghe được từ đoạn ghi âm (chuỗi rỗng nếu không nghe thấy tiếng nói).',
              },
            },
            required: ['spokenText'],
          },
        },
      }));

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as { spokenText?: string };
      return NextResponse.json({
        spokenText: typeof parsed.spokenText === 'string' ? parsed.spokenText.trim() : '',
      });
    }

    // Mode 2: Pronunciation evaluation against targetSentence
    if (!targetSentence) {
      return NextResponse.json(
        { error: 'Vui lòng chọn hoặc nhập câu mẫu cần chấm phát âm.' },
        { status: 400 }
      );
    }

    const expectedTokens = analyzeHanziSequence(targetSentence);
    const expectedSummary = expectedTokens
      .map((t, idx) => `${idx + 1}. "${t.char}" (${t.pinyin})`)
      .join(', ');

    const response = await generateWithFallbackModel(ai, (model) => ({
      model,
      contents: {
        parts: [
          audioPart,
          {
            text: [
              `Hãy nghe trực tiếp đoạn ghi âm tiếng Trung của học viên Việt Nam khi đọc câu mẫu: "${targetSentence}".`,
              expectedSummary ? `Danh sách từng chữ Hán theo đúng thứ tự: ${expectedSummary}.` : '',
              'Yêu cầu chấm điểm khắt khe, trung thực theo chuẩn Phổ thông Bắc Kinh dựa trên:',
              '1) Thanh mẫu (âm đầu: zh/ch/sh vs z/c/s, j/q/x, n/l, f/h, b/p, d/t, g/k...).',
              '2) Vận mẫu (vần mũi -n/-ng, u/ü, thanh tròn môi...).',
              '3) 4 thanh điệu + khinh thanh + biến điệu thanh 3, 一, 不.',
              'Nếu đoạn thu âm hoàn toàn im lặng hoặc không nghe thấy giọng nói tiếng Trung, đặt spokenText = "", score = 0, và ghi chú rõ trong feedback.',
              'Nếu có giọng đọc, đánh giá từng chữ trong charResults theo đúng thứ tự chữ Hán của câu mẫu.',
            ]
              .filter(Boolean)
              .join('\n'),
          },
        ],
      },
      config: {
        systemInstruction: [
          'Bạn là giám khảo luyện phát âm tiếng Trung chuẩn Bắc Kinh chuyên hướng dẫn học viên Việt Nam.',
          'Luôn phản hồi đúng cấu trúc JSON được chỉ định: spokenText, score (0-100), charResults ([{char, pinyin, status: "correct" | "tone_error" | "wrong", tip}]), feedback (tiếng Việt ngắn gọn, khích lệ, chỉ rõ chữ đọc tốt và chữ cần chỉnh thanh điệu).',
        ].join(' '),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            spokenText: {
              type: Type.STRING,
              description:
                'Chữ Hán thực tế nghe được từ giọng đọc (nếu không nghe thấy tiếng nói, trả về chuỗi rỗng).',
            },
            score: {
              type: Type.INTEGER,
              description: 'Điểm phát âm từ 0 đến 100.',
            },
            charResults: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  char: { type: Type.STRING },
                  pinyin: { type: Type.STRING },
                  status: {
                    type: Type.STRING,
                    description: 'Một trong ba giá trị: "correct", "tone_error", "wrong".',
                  },
                  tip: {
                    type: Type.STRING,
                    description: 'Nhận xét chi tiết ngắn gọn bằng tiếng Việt cho chữ Hán này.',
                  },
                },
                required: ['char', 'pinyin', 'status', 'tip'],
              },
            },
            feedback: {
              type: Type.STRING,
              description:
                'Nhận xét ngắn gọn, khích lệ bằng tiếng Việt chỉ ra chữ nào đọc tốt và chữ nào cần chỉnh thanh điệu.',
            },
          },
          required: ['spokenText', 'score', 'charResults', 'feedback'],
        },
      },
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
