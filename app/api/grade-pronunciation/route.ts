import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  normalizeComponentStatus,
  normalizeFinalNasalCheck,
  normalizeHeardToneDirection,
  normalizeToneNumber,
  type ConfusedPairDetail,
  type FinalNasalCheck,
  type GeminiLegacyCharItem,
  type PhoneticAnalysisResult,
  type SyllablePhoneticAnalysis,
} from '@/lib/phoneticAnalysisTypes';
import {
  analyzeHanziSequence,
  getNumberedTonePinyin,
  getToneMarkedPinyin,
} from '@/lib/pronunciationGrader';
import { authenticateBearerUser } from '@/lib/paymentServer';
import { NDDV_DAILY_AI_LIMIT } from '@/lib/nddvPricing';

export const runtime = 'nodejs';

function getTodayQuotaDateKey(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

const MAX_BASE64_BYTES = 12 * 1024 * 1024; // ~9 MB raw audio max
const MODEL_PRIORITY_LIST = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
] as const;

const FRIENDLY_BUSY_ERROR =
  'Máy chủ AI đang hơi đông người dùng một chút, bạn đợi 3 giây rồi bấm Đọc lại câu này nhé!';

let keyRotationCursor = 0;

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

function buildModelConfig(
  model: string,
  baseConfig: {
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  }
) {
  if (model === 'gemini-2.5-flash' || model === 'gemini-2.5-flash-lite') {
    return {
      ...baseConfig,
      temperature: 0.0,
      thinkingConfig: { thinkingBudget: 0 },
      responseMimeType: 'application/json',
    };
  }
  if (model === 'gemini-3.1-flash-lite') {
    return {
      ...baseConfig,
      temperature: 0.0,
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

function toneDirectionFromToneNum(toneNum: number): 'ngang' | 'đi lên' | 'trầm xuống' | 'rơi mạnh' | 'không rõ' {
  if (toneNum === 1) return 'ngang';
  if (toneNum === 2) return 'đi lên';
  if (toneNum === 3) return 'trầm xuống';
  if (toneNum === 4) return 'rơi mạnh';
  return 'không rõ';
}

function targetHasNasalCoda(targetPinyin: string): boolean {
  return /(?:an|ang|en|eng|in|ing|ian|iang|uan|uang|un|ong|iong)[1-5]?/i.test(
    targetPinyin
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
  );
}

function stripToneDigitsAndMarks(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[1-5]/g, '');
}

interface RawGeminiPhoneticResponse {
  heard_raw_pinyin?: string;
  heard_hanzi_note?: string;
  final_nasal_check?: string;
  overall_score?: number;
  mode_feedback?: string;
  syllables?: Array<{
    char?: string;
    target_pinyin?: string;
    heard_pinyin?: string;
    initial_status?: string;
    final_status?: string;
    tone_status?: string;
    target_tone?: number;
    heard_tone_direction?: string;
    issue_summary?: string;
  }>;
  mouth_tongue_tip?: string;
  confused_pair?: {
    target_hanzi?: string;
    target_pinyin?: string;
    confused_hanzi?: string;
    confused_pinyin?: string;
    contrast_tip?: string;
  } | null;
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
  // Chú ý: Trong chế độ chấm phát âm file thu (mode === 'grade'), TUYỆT ĐỐI KHÔNG đọc SpeechRecognition từ client
  const spokenInputText =
    mode === 'grade_text' && typeof body.spokenText === 'string'
      ? body.spokenText.trim().slice(0, 400)
      : '';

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

  // Optional shared daily AI quota check (only when Bearer token is provided and table exists)
  let quotaCtx: {
    dbClient: NonNullable<Awaited<ReturnType<typeof authenticateBearerUser>>['dbClient']>;
    userId: string;
    isAdmin: boolean;
    today: string;
    currentUsed: number;
  } | null = null;

  if (req.headers.get('authorization')?.toLowerCase().startsWith('bearer ')) {
    try {
      const auth = await authenticateBearerUser(req);
      if (auth.user && auth.dbClient) {
        const today = getTodayQuotaDateKey();
        let currentUsed = 0;
        const { data: mRow, error: mErr } = await auth.dbClient
          .from('user_nddv_mastery')
          .select('ai_quota_date, ai_quota_used')
          .eq('user_id', auth.user.id)
          .maybeSingle();

        if (!mErr) {
          if (mRow && String(mRow.ai_quota_date ?? '') === today) {
            currentUsed = Math.max(0, Number(mRow.ai_quota_used ?? 0) || 0);
          }
          if (!auth.isAdmin && currentUsed >= NDDV_DAILY_AI_LIMIT) {
            return NextResponse.json(
              {
                error: `Bạn đã dùng hết ${NDDV_DAILY_AI_LIMIT} lượt chấm AI hôm nay. Bạn vẫn có thể nghe mẫu 1× / 0.75× và làm bài trắc nghiệm không giới hạn nhé!`,
                quotaUsed: currentUsed,
                quotaRemaining: 0,
                quotaLimit: NDDV_DAILY_AI_LIMIT,
              },
              { status: 429 }
            );
          }
          quotaCtx = {
            dbClient: auth.dbClient,
            userId: auth.user.id,
            isAdmin: auth.isAdmin,
            today,
            currentUsed,
          };
        }
      }
    } catch {
      // Never block pronunciation grading if quota lookup is unavailable
    }
  }

  try {
    // Mode 1: Free-speak transcription from real audio blob only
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
        config: buildModelConfig(model, {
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

    // Mode 2: 2-Step Blind Listening Multimodal Pronunciation Evaluation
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
    const isSingleWordMode = expectedTokens.length <= 1;
    const analysisMode: 'word' | 'sentence' = isSingleWordMode ? 'word' : 'sentence';
    const resolvedMarkedPinyin =
      rawTargetPinyin || getToneMarkedPinyin(targetSentence) || targetSentence;
    const resolvedNumberedPinyin =
      getNumberedTonePinyin(targetSentence) || resolvedMarkedPinyin;

    const expectedSummary =
      expectedTokens.length > 0
        ? expectedTokens
            .map(
              (t) =>
                `${t.char}(pinyin=${t.pinyin}, tone=${t.tone === 0 ? 5 : t.tone}, initial=${
                  t.initial || 'mở'
                }, final=${t.final})`
            )
            .join(' | ')
        : `${targetSentence}(pinyin=${resolvedMarkedPinyin})`;

    const phoneticSchema = {
      type: Type.OBJECT,
      properties: {
        heard_raw_pinyin: { type: Type.STRING },
        heard_hanzi_note: { type: Type.STRING },
        final_nasal_check: {
          type: Type.STRING,
          enum: [
            'đạt',
            'thiếu -n',
            'nhầm -n thành -ng',
            'nhầm -ng thành -n',
            'không áp dụng',
          ],
        },
        overall_score: { type: Type.INTEGER },
        mode_feedback: { type: Type.STRING },
        syllables: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              char: { type: Type.STRING },
              target_pinyin: { type: Type.STRING },
              heard_pinyin: { type: Type.STRING },
              initial_status: { type: Type.STRING, enum: ['ok', 'warn'] },
              final_status: { type: Type.STRING, enum: ['ok', 'warn'] },
              tone_status: { type: Type.STRING, enum: ['ok', 'warn'] },
              target_tone: { type: Type.INTEGER },
              heard_tone_direction: {
                type: Type.STRING,
                enum: ['ngang', 'đi lên', 'trầm xuống', 'rơi mạnh', 'không rõ'],
              },
              issue_summary: { type: Type.STRING },
            },
            required: [
              'char',
              'target_pinyin',
              'heard_pinyin',
              'initial_status',
              'final_status',
              'tone_status',
              'target_tone',
              'heard_tone_direction',
              'issue_summary',
            ],
          },
        },
        mouth_tongue_tip: { type: Type.STRING },
        confused_pair: {
          type: Type.OBJECT,
          nullable: true,
          properties: {
            target_hanzi: { type: Type.STRING },
            target_pinyin: { type: Type.STRING },
            confused_hanzi: { type: Type.STRING },
            confused_pinyin: { type: Type.STRING },
            contrast_tip: { type: Type.STRING },
          },
          required: [
            'target_hanzi',
            'target_pinyin',
            'confused_hanzi',
            'confused_pinyin',
            'contrast_tip',
          ],
        },
      },
      required: [
        'heard_raw_pinyin',
        'heard_hanzi_note',
        'final_nasal_check',
        'overall_score',
        'mode_feedback',
        'syllables',
        'mouth_tongue_tip',
        'confused_pair',
      ],
    };

    const systemInstruction = [
      'Bạn là chuyên gia ngữ âm học tiếng Trung Phổ thông Bắc Kinh (Putonghua) với cơ chế CHẤM NGHE MÙ 2 BƯỚC.',
      'QUY TẮC TỐI THƯỢNG:',
      '- BƯỚC 1 (Nghe mù thuần acoustic): Nghe trực tiếp sóng âm trong audio, tuyệt đối KHÔNG đoán theo từ mục tiêu hay từ tần suất cao hơn (ví dụ không tự biến "nǐ" thành "nín" hay ngược lại). Nghe được âm đầu gì (b/p, d/t, g/k, j/q, zh/z, ch/c, sh/s), vần & đuôi mũi gì (-n, -ng hay vần mở), thanh điệu thực tế đi hướng nào (ngang / đi lên / trầm xuống / rơi mạnh) thì ghi trung thực tuyệt đối vào "heard_raw_pinyin" và từng syllable.heard_pinyin.',
      '- Đặc biệt soi kỹ âm mũi cuối -n vs -ng và các cặp dễ nhầm: 您(nín) vs 你(nǐ), 买(mǎi) vs 卖(mài), 四(sì) vs 十(shí), 吃(chī) vs 次(cì), b/p, d/t, g/k, j/q, zh/z, ch/c, sh/s, -n/-ng.',
      '- Nếu mục tiêu là 您 (nín) mà audio hụt đuôi mũi -n hoặc thanh không đi lên (nghe giống nǐ hoặc ní), BẮT BUỘC ghi heard_raw_pinyin="nǐ" (hoặc "ní"), final_nasal_check="thiếu -n", hạ điểm rõ (<= 65), và điền confused_pair chỉ rõ 您(nín) vs 你(nǐ).',
      '- BƯỚC 2 (Đối chiếu theo chế độ):',
      isSingleWordMode
        ? '  * CHẾ ĐỘ TỪ LẺ: Soi nghiêm ngặt thanh mẫu (bật hơi/uốn lưỡi), vận mẫu/đuôi mũi -n/-ng và đường đi thanh điệu gốc (không du di biến điệu).'
        : '  * CHẾ ĐỘ CẢ CÂU: Chấp nhận biến điệu chuẩn Bắc Kinh (你好 -> ní hǎo, 一个 -> yí gè, 不是 -> bú shì, nửa thanh 3) và nhận xét thêm nhịp ngắt câu trong mode_feedback.',
      '- Chỉ trả về JSON hợp lệ đúng schema, không markdown.',
    ].join('\n');

    const promptText =
      mode === 'grade_text'
        ? [
            `Mục tiêu cần đối chiếu: "${targetSentence}" (Pinyin: ${resolvedMarkedPinyin} | ${resolvedNumberedPinyin}).`,
            `Chi tiết: ${expectedSummary}.`,
            `Văn bản học viên nhập: "${spokenInputText}".`,
            `Chế độ: ${isSingleWordMode ? 'Từ lẻ' : 'Cả câu'}. Thực hiện đối chiếu và trả JSON chuẩn.`,
          ].join('\n')
        : [
            'HÃY NGHE FILE ÂM THANH ĐÍNH KÈM THEO ĐÚNG 2 BƯỚC:',
            'Bước 1: Nghe mù thuần âm học (không nhìn trước đáp án để đoán), chép trung thực âm bạn thực sự nghe vào "heard_raw_pinyin" (ví dụ: nếu thiếu âm mũi -n ở nín thì ghi "ní" hoặc "nǐ"). Nếu im lặng hoặc không có tiếng người nói tiếng Trung, trả heard_raw_pinyin="" và overall_score=0.',
            `Bước 2: Đối chiếu bản nghe thực tế với MỤC TIÊU "${targetSentence}" (${resolvedMarkedPinyin} | thanh số: ${resolvedNumberedPinyin}).`,
            `Chi tiết âm tiết mục tiêu: ${expectedSummary}.`,
            `Ngữ cảnh chấm: ${
              isSingleWordMode
                ? 'TỪ LẺ — soi kỹ thanh mẫu bật hơi/uốn lưỡi, đuôi mũi -n/-ng và đường đi thanh điệu gốc.'
                : 'CẢ CÂU — chấp nhận biến điệu chuẩn Bắc Kinh (你好->ní hǎo, 一个->yí gè, 不是->bú shì, nửa thanh 3) và nhận xét nhịp ngắt câu.'
            }`,
            'Ghi target_tone bằng số 1, 2, 3, 4 hoặc 5 (5 = khinh thanh/thanh nhẹ).',
            'Nếu không có lỗi nhầm cặp gần âm, đặt confused_pair = null.',
          ].join('\n');

    const response = await generateWithAutoFallback(apiKeys, (model) => ({
      model,
      contents:
        mode === 'grade_text'
          ? promptText
          : {
              parts: [audioPart, { text: promptText }],
            },
      config: buildModelConfig(model, {
        systemInstruction,
        responseSchema: phoneticSchema,
      }),
    }));

    const rawJsonText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawJsonText) as RawGeminiPhoneticResponse;

    const heardRawPinyin =
      typeof parsed.heard_raw_pinyin === 'string' ? parsed.heard_raw_pinyin.trim() : '';

    if (!heardRawPinyin) {
      return NextResponse.json({
        heard_raw_pinyin: '',
        heard_hanzi_note: 'Chưa nhận diện thấy tiếng nói tiếng Trung rõ ràng trong đoạn thu âm.',
        final_nasal_check: 'không áp dụng',
        overall_score: 0,
        mode_feedback: 'Hãy giữ nút thu âm, đọc to và rõ vào micro rồi thử lại nhé.',
        syllables: [],
        mouth_tongue_tip: 'Đặt micro cách miệng 10–15 cm và phát âm dứt khoát hết âm cuối.',
        confused_pair: null,
        analysis_mode: analysisMode,
        spokenText: '',
        score: 0,
        charResults: [],
        feedback: 'Chưa nghe thấy giọng đọc tiếng Trung rõ ràng trong đoạn ghi âm.',
      } satisfies PhoneticAnalysisResult);
    }

    let finalNasalCheck: FinalNasalCheck = normalizeFinalNasalCheck(parsed.final_nasal_check);
    const hasNasalInTarget = targetHasNasalCoda(resolvedNumberedPinyin);
    if (!hasNasalInTarget) {
      finalNasalCheck = 'không áp dụng';
    }

    const aiSyllables = Array.isArray(parsed.syllables) ? parsed.syllables : [];

    const normalizedSyllables: SyllablePhoneticAnalysis[] =
      expectedTokens.length > 0
        ? expectedTokens.map((tok, idx) => {
            const matched =
              aiSyllables[idx] && aiSyllables[idx]?.char === tok.char
                ? aiSyllables[idx]
                : aiSyllables.find((s) => s?.char === tok.char) ?? aiSyllables[idx];

            const targetTone = normalizeToneNumber(
              matched?.target_tone ?? (tok.tone === 0 ? 5 : tok.tone)
            );
            const initialStatus = normalizeComponentStatus(matched?.initial_status);
            let finalStatus = normalizeComponentStatus(matched?.final_status);
            let toneStatus = normalizeComponentStatus(matched?.tone_status);
            const heardPinyin =
              typeof matched?.heard_pinyin === 'string' && matched.heard_pinyin.trim()
                ? matched.heard_pinyin.trim()
                : expectedTokens.length === 1
                ? heardRawPinyin
                : tok.pinyin;

            // Bảo vệ logic: nếu AI ghi nhận lỗi đuôi mũi hoặc riêng chữ 您 bị nghe thành ni/nǐ/ní -> ép final_status='warn'
            const heardBase = stripToneDigitsAndMarks(heardPinyin);
            const targetBase = stripToneDigitsAndMarks(tok.pinyin);
            if (targetBase.endsWith('n') && !heardBase.endsWith('n') && !heardBase.endsWith('ng')) {
              finalStatus = 'warn';
              if (finalNasalCheck === 'đạt' || finalNasalCheck === 'không áp dụng') {
                finalNasalCheck = 'thiếu -n';
              }
            }
            if (
              targetBase.endsWith('ng') &&
              heardBase.endsWith('n') &&
              !heardBase.endsWith('ng')
            ) {
              finalStatus = 'warn';
              if (finalNasalCheck === 'đạt' || finalNasalCheck === 'không áp dụng') {
                finalNasalCheck = 'nhầm -ng thành -n';
              }
            }

            if (tok.char === '您' && (heardPinyin === 'nǐ' || heardPinyin === 'ni' || heardPinyin === 'ní')) {
              toneStatus = heardPinyin === 'ní' ? toneStatus : 'warn';
            }

            const issueSummary =
              typeof matched?.issue_summary === 'string' && matched.issue_summary.trim()
                ? matched.issue_summary.trim()
                : initialStatus === 'ok' && finalStatus === 'ok' && toneStatus === 'ok'
                ? `Âm tiết "${tok.char}" (${tok.pinyin}) phát âm rõ và giữ đúng thanh ${targetTone === 5 ? 'nhẹ' : targetTone}.`
                : `Cần chỉnh ${toneStatus === 'warn' ? 'cao độ thanh điệu' : ''}${
                    toneStatus === 'warn' && finalStatus === 'warn' ? ' và ' : ''
                  }${finalStatus === 'warn' ? 'vần / âm cuối' : ''} ở chữ "${tok.char}" (${tok.pinyin}).`;

            return {
              char: tok.char,
              target_pinyin:
                typeof matched?.target_pinyin === 'string' && matched.target_pinyin.trim()
                  ? matched.target_pinyin.trim()
                  : tok.pinyin || getToneMarkedPinyin(tok.char),
              heard_pinyin: heardPinyin,
              initial_status: initialStatus,
              final_status: finalStatus,
              tone_status: toneStatus,
              target_tone: targetTone,
              heard_tone_direction: matched?.heard_tone_direction
                ? normalizeHeardToneDirection(matched.heard_tone_direction)
                : toneDirectionFromToneNum(targetTone),
              issue_summary: issueSummary,
            };
          })
        : [
            {
              char: targetSentence,
              target_pinyin: resolvedMarkedPinyin,
              heard_pinyin: heardRawPinyin,
              initial_status: normalizeComponentStatus(aiSyllables[0]?.initial_status),
              final_status: normalizeComponentStatus(aiSyllables[0]?.final_status),
              tone_status: normalizeComponentStatus(aiSyllables[0]?.tone_status),
              target_tone: normalizeToneNumber(aiSyllables[0]?.target_tone ?? 1),
              heard_tone_direction: normalizeHeardToneDirection(
                aiSyllables[0]?.heard_tone_direction
              ),
              issue_summary:
                aiSyllables[0]?.issue_summary?.trim() ||
                `Đã đối chiếu âm "${targetSentence}" với âm máy nghe được "${heardRawPinyin}".`,
            },
          ];

    let rawScore = Number(parsed.overall_score);
    let boundedScore = Number.isFinite(rawScore)
      ? Math.max(0, Math.min(100, Math.round(rawScore)))
      : 0;

    // Đảm bảo trừ điểm rõ ràng khi thiếu/nhầm âm mũi -n/-ng hoặc có lỗi thanh/âm tiết ở từ đơn
    if (
      finalNasalCheck === 'thiếu -n' ||
      finalNasalCheck === 'nhầm -n thành -ng' ||
      finalNasalCheck === 'nhầm -ng thành -n'
    ) {
      boundedScore = Math.min(boundedScore, 68);
    }

    // Chuẩn hóa confused_pair (chỉ giữ khi thực sự có cặp gần âm)
    let confusedPair: ConfusedPairDetail | null = null;
    if (
      parsed.confused_pair &&
      typeof parsed.confused_pair === 'object' &&
      typeof parsed.confused_pair.target_hanzi === 'string' &&
      typeof parsed.confused_pair.confused_hanzi === 'string' &&
      parsed.confused_pair.target_hanzi.trim() &&
      parsed.confused_pair.confused_hanzi.trim() &&
      (parsed.confused_pair.target_hanzi.trim() !== parsed.confused_pair.confused_hanzi.trim() ||
        parsed.confused_pair.target_pinyin?.trim() !== parsed.confused_pair.confused_pinyin?.trim())
    ) {
      confusedPair = {
        target_hanzi: parsed.confused_pair.target_hanzi.trim(),
        target_pinyin: parsed.confused_pair.target_pinyin?.trim() || resolvedMarkedPinyin,
        confused_hanzi: parsed.confused_pair.confused_hanzi.trim(),
        confused_pinyin: parsed.confused_pair.confused_pinyin?.trim() || heardRawPinyin,
        contrast_tip:
          parsed.confused_pair.contrast_tip?.trim() ||
          'Nghe chậm 0.75x hai âm cạnh nhau để phân biệt khẩu hình và thanh điệu.',
      };
    }

    // Bảo vệ cặp kinh điển 您 (nín) vs 你 (nǐ) nếu AI phát hiện thiếu -n hoặc nghe thành ni/nǐ mà quên điền confused_pair
    if (
      !confusedPair &&
      targetSentence.includes('您') &&
      (finalNasalCheck === 'thiếu -n' ||
        ['ni', 'nǐ', 'ní'].includes(heardRawPinyin.toLowerCase()))
    ) {
      confusedPair = {
        target_hanzi: '您',
        target_pinyin: 'nín',
        confused_hanzi: '你',
        confused_pinyin: 'nǐ',
        contrast_tip:
          '您 (nín) kéo giọng đi lên rõ (thanh 2) và chạm đầu lưỡi lên nướu trên ở cuối âm -n; khác với 你 (nǐ) trầm xuống không có đuôi mũi.',
      };
    }

    const heardHanziNote =
      typeof parsed.heard_hanzi_note === 'string' && parsed.heard_hanzi_note.trim()
        ? parsed.heard_hanzi_note.trim()
        : confusedPair
        ? `Nghe gần giống ${confusedPair.confused_hanzi} (${confusedPair.confused_pinyin})`
        : `Âm nghe được: ${heardRawPinyin}`;

    const modeFeedback =
      typeof parsed.mode_feedback === 'string' && parsed.mode_feedback.trim()
        ? parsed.mode_feedback.trim()
        : isSingleWordMode
        ? 'Chế độ Từ lẻ: đã đối chiếu thanh mẫu, vần/đuôi mũi và thanh điệu gốc.'
        : 'Chế độ Cả câu: đã đối chiếu biến điệu chuẩn Bắc Kinh và nhịp ngắt câu.';

    const mouthTongueTip =
      typeof parsed.mouth_tongue_tip === 'string' && parsed.mouth_tongue_tip.trim()
        ? parsed.mouth_tongue_tip.trim()
        : 'Giữ hơi ổn định và phát âm trọn vẹn âm cuối trước khi ngừng hơi.';

    // Dựng trường tương thích ngược cho AiSpeakingStudio / lịch sử học tập
    const legacyCharResults: GeminiLegacyCharItem[] = normalizedSyllables.map((s) => {
      const hasInitialOrFinalWarn = s.initial_status === 'warn' || s.final_status === 'warn';
      const hasToneWarn = s.tone_status === 'warn';
      const status: GeminiLegacyCharItem['status'] =
        !hasInitialOrFinalWarn && !hasToneWarn
          ? 'correct'
          : hasInitialOrFinalWarn && !hasToneWarn
          ? 'wrong'
          : hasInitialOrFinalWarn
          ? 'wrong'
          : 'tone_error';

      return {
        char: s.char,
        pinyin: s.target_pinyin,
        status,
        tip: s.issue_summary,
      };
    });

    const payload: PhoneticAnalysisResult = {
      heard_raw_pinyin: heardRawPinyin,
      heard_hanzi_note: heardHanziNote,
      final_nasal_check: finalNasalCheck,
      overall_score: boundedScore,
      mode_feedback: modeFeedback,
      syllables: normalizedSyllables,
      mouth_tongue_tip: mouthTongueTip,
      confused_pair: confusedPair,
      analysis_mode: analysisMode,
      spokenText: `${heardRawPinyin}${heardHanziNote ? ` (${heardHanziNote})` : ''}`,
      score: boundedScore,
      charResults: legacyCharResults,
      feedback: mouthTongueTip,
    };

    let quotaMeta: { quotaUsed?: number; quotaRemaining?: number; quotaLimit?: number } = {};
    if (quotaCtx) {
      const nextUsed = quotaCtx.isAdmin ? quotaCtx.currentUsed : quotaCtx.currentUsed + 1;
      if (!quotaCtx.isAdmin) {
        try {
          await quotaCtx.dbClient.from('user_nddv_mastery').upsert({
            user_id: quotaCtx.userId,
            ai_quota_date: quotaCtx.today,
            ai_quota_used: nextUsed,
            updated_at: new Date().toISOString(),
          });
        } catch {
          // Non-fatal
        }
      }
      quotaMeta = {
        quotaUsed: nextUsed,
        quotaRemaining: quotaCtx.isAdmin
          ? NDDV_DAILY_AI_LIMIT
          : Math.max(0, NDDV_DAILY_AI_LIMIT - nextUsed),
        quotaLimit: NDDV_DAILY_AI_LIMIT,
      };
    }

    return NextResponse.json({
      ...payload,
      ...quotaMeta,
    });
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
