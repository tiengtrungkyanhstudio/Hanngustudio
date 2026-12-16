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
  verifyUserHasHsk1BundleAccess,
} from '@/lib/paymentServer';
import { normalizeContextProgress } from '@/lib/vipContexts';

export const runtime = 'nodejs';

const MAX_BASE64_BYTES = 10 * 1024 * 1024;

function normalizeAudioMimeType(rawMime: unknown): string {
  if (typeof rawMime !== 'string' || !rawMime.trim()) return 'audio/mp4';
  const base = rawMime.split(';')[0]?.trim().toLowerCase() ?? 'audio/mp4';
  if (base === 'audio/x-m4a' || base === 'audio/m4a' || base === 'video/mp4') {
    return 'audio/mp4';
  }
  return base.startsWith('audio/') ? base : 'audio/mp4';
}

interface RoleplayHistoryItem {
  speaker: 'ai' | 'user';
  hanzi: string;
  pinyin?: string;
}

interface RoleplayTurnResult {
  spokenText: string;
  spokenPinyin: string;
  pronunciationScore: number;
  pronunciationTip: string;
  replyHanzi: string;
  replyPinyin: string;
  replyMeaning: string;
  nextSuggestedReplyHanzi: string;
  nextSuggestedReplyPinyin: string;
  nextSuggestedReplyMeaning: string;
  isCompleted: boolean;
}

async function runRoleplayTurnWithGemini(params: {
  contextTitle: string;
  persona: string;
  setting: string;
  turnNumber: number;
  lastAiPrompt: string;
  history: RoleplayHistoryItem[];
  cleanBase64: string;
  mimeType: string;
  spokenInputText: string;
}): Promise<RoleplayTurnResult> {
  const keys = getRotatedGeminiKeys();
  if (keys.length === 0) {
    throw new Error('Máy chủ chưa cấu hình GEMINI_API_KEY cho tính năng Nhập vai AI.');
  }

  const historyLines = params.history
    .slice(-6)
    .map((h) => `${h.speaker === 'ai' ? params.persona : 'Học viên'}: ${h.hanzi}`)
    .join('\n');

  const isFinalTurn = params.turnNumber >= 4;

  const systemInstruction = `Bạn đang đóng vai "${params.persona}" trong bối cảnh thực tế "${params.contextTitle}" (${params.setting}) để luyện đối đáp tiếng Trung chuẩn Bắc Kinh với học viên Việt Nam.
Nhiệm vụ của bạn trong mỗi lượt:
1. Nếu có file ghi âm của học viên: hãy nghe kỹ giọng nói tiếng Trung, chép lại chữ Hán Giản thể học viên vừa nói vào "spokenText" và phiên âm vào "spokenPinyin". Chấm điểm phát âm Bắc Kinh (thanh điệu, bật hơi, uốn lưỡi) từ 0 đến 100 vào "pronunciationScore", và viết 1 mẹo chỉnh âm ngắn gọn bằng tiếng Việt (<= 22 từ) vào "pronunciationTip". (Nếu không nghe thấy tiếng nói rõ ràng, trả spokenText="", pronunciationScore=0, pronunciationTip hướng dẫn nói to rõ hơn và nhắc lại câu hỏi nhẹ nhàng).
2. Nếu học viên gửi text ("spokenInputText"): giữ nguyên spokenText, ước lượng spokenPinyin, đặt pronunciationScore = 85 và gợi ý cách nhấn nhá tự nhiên vào pronunciationTip.
3. Đáp lại tự nhiên bằng tiếng Trung Giản thể ngắn gọn (1–2 câu chuẩn thực tế, phù hợp trình độ sơ-trung cấp) với tư cách "${params.persona}" vào "replyHanzi", kèm "replyPinyin" và "replyMeaning" (tiếng Việt).
4. ${
    isFinalTurn
      ? 'Đây là lượt kết thúc cuộc hội thoại (lượt 4): hãy chốt lại tình huống tự nhiên/hài lòng và đặt isCompleted=true, nextSuggestedReplyHanzi="谢谢您，我明白了！", nextSuggestedReplyPinyin="Xièxie nín, wǒ míngbai le!", nextSuggestedReplyMeaning="Cảm ơn anh/chị, tôi hiểu rồi ạ!".'
      : 'Đặt câu hỏi hoặc tình huống tiếp nối tự nhiên cho lượt tiếp theo (isCompleted=false) và cung cấp gợi ý trả lời ngắn gọn vào nextSuggestedReplyHanzi/Pinyin/Meaning.'
  }
CHỈ TRẢ VỀ JSON HỢP LỆ.`;

  const promptText = `Lượt hiện tại của học viên: ${params.turnNumber}/4.
Lịch sử hội thoại gần nhất:
${historyLines || `(Lượt mở đầu) ${params.persona}: ${params.lastAiPrompt}`}
${
  params.spokenInputText
    ? `Học viên vừa nhập câu trả lời: "${params.spokenInputText}".`
    : 'Học viên vừa gửi đoạn ghi âm trả lời câu thoại trên. Hãy nghe và phản hồi đúng quy trình.'
}`;

  const jsonSchema = {
    type: 'object',
    properties: {
      spokenText: { type: 'string' },
      spokenPinyin: { type: 'string' },
      pronunciationScore: { type: 'integer' },
      pronunciationTip: { type: 'string' },
      replyHanzi: { type: 'string' },
      replyPinyin: { type: 'string' },
      replyMeaning: { type: 'string' },
      nextSuggestedReplyHanzi: { type: 'string' },
      nextSuggestedReplyPinyin: { type: 'string' },
      nextSuggestedReplyMeaning: { type: 'string' },
      isCompleted: { type: 'boolean' },
    },
    required: [
      'spokenText',
      'spokenPinyin',
      'pronunciationScore',
      'pronunciationTip',
      'replyHanzi',
      'replyPinyin',
      'replyMeaning',
      'nextSuggestedReplyHanzi',
      'nextSuggestedReplyPinyin',
      'nextSuggestedReplyMeaning',
      'isCompleted',
    ],
  };

  let lastError: unknown = null;

  for (const apiKey of keys) {
    const ai = createGeminiServerClient(apiKey);

    // 1. Primary: Interactions API (gemini-4-hydrogen)
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: params.cleanBase64
          ? [
              { type: 'text', text: promptText },
              {
                type: 'audio',
                data: params.cleanBase64,
                mime_type: params.mimeType as 'audio/mp4',
              },
            ]
          : promptText,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: jsonSchema,
        } as unknown as Record<string, unknown>,
        store: false,
      });

      const out = typeof interaction.output_text === 'string' ? interaction.output_text.trim() : '';
      if (out) {
        const parsed = extractJsonFromModelText(out);
        if (typeof parsed.replyHanzi === 'string' && parsed.replyHanzi.trim()) {
          return {
            spokenText: String(parsed.spokenText ?? '').trim(),
            spokenPinyin: String(parsed.spokenPinyin ?? '').trim(),
            pronunciationScore: Math.max(
              0,
              Math.min(100, Math.round(Number(parsed.pronunciationScore) || 0))
            ),
            pronunciationTip: String(parsed.pronunciationTip ?? '').trim(),
            replyHanzi: String(parsed.replyHanzi ?? '').trim(),
            replyPinyin: String(parsed.replyPinyin ?? '').trim(),
            replyMeaning: String(parsed.replyMeaning ?? '').trim(),
            nextSuggestedReplyHanzi: String(parsed.nextSuggestedReplyHanzi ?? '').trim(),
            nextSuggestedReplyPinyin: String(parsed.nextSuggestedReplyPinyin ?? '').trim(),
            nextSuggestedReplyMeaning: String(parsed.nextSuggestedReplyMeaning ?? '').trim(),
            isCompleted: Boolean(parsed.isCompleted || isFinalTurn),
          };
        }
      }
    } catch (err) {
      lastError = err;
      if (!isRetryableGeminiError(err)) {
        console.warn('[vip/roleplay] Primary interaction fallback:', err);
      }
    }

    // 2. Fallback: generateContent (gemini-2.5-flash-lite / gemini-2.5-flash)
    for (const model of ['gemini-2.5-flash', 'gemini-2.5-flash-lite'] as const) {
      try {
        const contents = params.cleanBase64
          ? {
              parts: [
                {
                  inlineData: {
                    mimeType: params.mimeType,
                    data: params.cleanBase64,
                  },
                },
                { text: promptText },
              ],
            }
          : promptText;

        const res = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            temperature: 0.35,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                spokenText: { type: Type.STRING },
                spokenPinyin: { type: Type.STRING },
                pronunciationScore: { type: Type.INTEGER },
                pronunciationTip: { type: Type.STRING },
                replyHanzi: { type: Type.STRING },
                replyPinyin: { type: Type.STRING },
                replyMeaning: { type: Type.STRING },
                nextSuggestedReplyHanzi: { type: Type.STRING },
                nextSuggestedReplyPinyin: { type: Type.STRING },
                nextSuggestedReplyMeaning: { type: Type.STRING },
                isCompleted: { type: Type.BOOLEAN },
              },
              required: [
                'spokenText',
                'spokenPinyin',
                'pronunciationScore',
                'pronunciationTip',
                'replyHanzi',
                'replyPinyin',
                'replyMeaning',
                'nextSuggestedReplyHanzi',
                'nextSuggestedReplyPinyin',
                'nextSuggestedReplyMeaning',
                'isCompleted',
              ],
            },
          },
        });

        const text = typeof res.text === 'string' ? res.text.trim() : '';
        if (text) {
          const parsed = extractJsonFromModelText(text);
          if (typeof parsed.replyHanzi === 'string' && parsed.replyHanzi.trim()) {
            return {
              spokenText: String(parsed.spokenText ?? '').trim(),
              spokenPinyin: String(parsed.spokenPinyin ?? '').trim(),
              pronunciationScore: Math.max(
                0,
                Math.min(100, Math.round(Number(parsed.pronunciationScore) || 0))
              ),
              pronunciationTip: String(parsed.pronunciationTip ?? '').trim(),
              replyHanzi: String(parsed.replyHanzi ?? '').trim(),
              replyPinyin: String(parsed.replyPinyin ?? '').trim(),
              replyMeaning: String(parsed.replyMeaning ?? '').trim(),
              nextSuggestedReplyHanzi: String(parsed.nextSuggestedReplyHanzi ?? '').trim(),
              nextSuggestedReplyPinyin: String(parsed.nextSuggestedReplyPinyin ?? '').trim(),
              nextSuggestedReplyMeaning: String(parsed.nextSuggestedReplyMeaning ?? '').trim(),
              isCompleted: Boolean(parsed.isCompleted || isFinalTurn),
            };
          }
        }
      } catch (err) {
        lastError = err;
        if (!isRetryableGeminiError(err)) throw err;
      }
    }
  }

  throw lastError ?? new Error('Gia sư Nhập vai AI đang tạm bận, vui lòng thử nói lại.');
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
        error: 'Nhập vai Đối đáp Thực tế AI chỉ mở khóa cho học viên sở hữu Trọn Bộ HSK 1 (3.0).',
      },
      { status: 403 }
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'Dữ liệu hội thoại không hợp lệ.' }, { status: 400 });
  }

  const contextKey = typeof body.contextKey === 'string' ? body.contextKey.trim().slice(0, 80) : '';
  const contextTitle =
    typeof body.contextTitle === 'string' && body.contextTitle.trim()
      ? body.contextTitle.trim().slice(0, 120)
      : 'Giao tiếp thực tế';
  const persona =
    typeof body.persona === 'string' && body.persona.trim()
      ? body.persona.trim().slice(0, 120)
      : 'Đối tác người Trung Quốc';
  const setting =
    typeof body.setting === 'string' && body.setting.trim()
      ? body.setting.trim().slice(0, 200)
      : contextTitle;
  const turnNumber = Math.max(1, Math.min(8, Math.floor(Number(body.turnNumber) || 1)));
  const lastAiPrompt =
    typeof body.lastAiPrompt === 'string' ? body.lastAiPrompt.trim().slice(0, 300) : '';

  const rawBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
  const cleanBase64 = rawBase64.includes(',') ? rawBase64.split(',').pop() ?? '' : rawBase64;
  const mimeType = normalizeAudioMimeType(body.mimeType);
  const spokenInputText =
    typeof body.spokenText === 'string' ? body.spokenText.trim().slice(0, 300) : '';

  if (!cleanBase64 && !spokenInputText) {
    return NextResponse.json(
      { ok: false, error: 'Vui lòng thu âm câu trả lời hoặc nhập nội dung đối đáp.' },
      { status: 400 }
    );
  }

  if (cleanBase64.length > MAX_BASE64_BYTES) {
    return NextResponse.json(
      { ok: false, error: 'Đoạn thu âm vượt quá dung lượng cho phép.' },
      { status: 413 }
    );
  }

  const history: RoleplayHistoryItem[] = Array.isArray(body.history)
    ? body.history
        .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
        .slice(-8)
        .map((h) => ({
          speaker: (h.speaker === 'user' ? 'user' : 'ai') as 'ai' | 'user',
          hanzi: String(h.hanzi ?? '').trim().slice(0, 240),
          pinyin: typeof h.pinyin === 'string' ? h.pinyin.trim().slice(0, 240) : undefined,
        }))
        .filter((h) => h.hanzi.length > 0)
    : [];

  let result: RoleplayTurnResult;
  try {
    result = await runRoleplayTurnWithGemini({
      contextTitle,
      persona,
      setting,
      turnNumber,
      lastAiPrompt,
      history,
      cleanBase64,
      mimeType,
      spokenInputText,
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Gia sư Nhập vai AI tạm bận, vui lòng thử lại.';
    return NextResponse.json({ ok: false, error: msg }, { status: 503 });
  }

  // Persist roleplay turn count in user_learning_analytics.context_progress if available
  if (contextKey && result.spokenText) {
    try {
      const { data: existingRow, error: fetchErr } = await auth.dbClient
        .from('user_learning_analytics')
        .select('context_progress')
        .eq('user_id', auth.user.id)
        .maybeSingle();

      if (!fetchErr || !isMissingTableError(fetchErr)) {
        const currentProgress = normalizeContextProgress(
          (existingRow as Record<string, unknown> | null)?.context_progress
        );
        const prev = currentProgress[contextKey] ?? {
          completed: 0,
          total: 6,
          bestScore: 0,
          roleplayTurns: 0,
          updatedAt: null,
        };
        currentProgress[contextKey] = {
          ...prev,
          roleplayTurns: prev.roleplayTurns + 1,
          updatedAt: new Date().toISOString(),
        };
        await auth.dbClient
          .from('user_learning_analytics')
          .update({
            context_progress: currentProgress,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', auth.user.id);
      }
    } catch {
      // Non-fatal
    }
  }

  return NextResponse.json({
    ok: true,
    result,
  });
}
