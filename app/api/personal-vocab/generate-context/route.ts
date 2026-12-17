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
  verifyUserHasHsk1BundleAccess,
} from '@/lib/paymentServer';
import { slugifyVietnamese } from '@/lib/types';

export const runtime = 'nodejs';

export interface GeneratedPersonalVocabItem {
  hanzi: string;
  pinyin: string;
  han_viet: string;
  meaning: string;
  hsk1_anchor: string;
  context_sentence: string;
  context_pinyin: string;
  context_meaning: string;
  memory_tip: string;
}

function normalizeGeneratedItems(
  raw: unknown,
  targetCount: number
): GeneratedPersonalVocabItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: GeneratedPersonalVocabItem[] = [];

  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const hanzi = String(r.hanzi ?? '').trim();
    const pinyin = String(r.pinyin ?? '').trim();
    const meaning = String(r.meaning ?? '').trim();
    if (!hanzi || !meaning || seen.has(hanzi)) continue;
    seen.add(hanzi);

    out.push({
      hanzi,
      pinyin,
      han_viet: String(r.han_viet ?? '').trim(),
      meaning,
      hsk1_anchor: String(r.hsk1_anchor ?? '').trim(),
      context_sentence: String(r.context_sentence ?? '').trim(),
      context_pinyin: String(r.context_pinyin ?? '').trim(),
      context_meaning: String(r.context_meaning ?? '').trim(),
      memory_tip: String(r.memory_tip ?? '').trim(),
    });
    if (out.length >= targetCount) break;
  }

  return out;
}

async function generateContextualPackWithGemini(
  contextGoal: string,
  wordCount: 8 | 12 | 15
): Promise<{ description: string; items: GeneratedPersonalVocabItem[] }> {
  const keys = getRotatedGeminiKeys();
  if (keys.length === 0) {
    throw new Error('Máy chủ chưa cấu hình GEMINI_API_KEY để tạo bộ từ vựng AI.');
  }

  const systemInstruction = `Bạn là Chuyên gia sư phạm tiếng Trung Phổ thông (chuẩn Bắc Kinh) tại Hán Ngữ Studio.
Người học có trình độ nền HSK 1 (3.0) và muốn học từ vựng biến tấu thực chiến (HSK 1+) cho đúng bối cảnh riêng: "${contextGoal}".

NHIỆM VỤ BẮT BUỘC:
1. Sinh ĐÚNG ${wordCount} từ/cụm từ thực chiến dùng ngay trong bối cảnh "${contextGoal}".
2. Dùng chữ Hán Giản thể chuẩn, Pinyin có dấu thanh điệu chính xác tuyệt đối, Hán Việt ngắn gọn.
3. MỖI từ phải bám vào một MẪU CÂU NEO HSK 1 CỰC ĐƠN GIẢN (hsk1_anchor: tiếng Trung ngắn + nghĩa tiếng Việt trong ngoặc) rồi BIẾN TẤU ngay sang 1 CÂU GIAO TIẾP BỐI CẢNH RIÊNG (context_sentence, context_pinyin, context_meaning) để người mới dễ liên kết kiến thức cũ sang việc thật.
4. memory_tip: 1 dòng mẹo nhớ ngắn gọn (gợi bộ thủ quen thuộc, cách ghép chữ hoặc lưu ý nói chuyện tự nhiên).
5. description: 1 câu mô tả ngắn mục tiêu thực chiến của bộ tài liệu này.`;

  const userPrompt = `Hãy biên soạn bộ ${wordCount} từ vựng Biến tấu HSK 1+ cho bối cảnh: "${contextGoal}". Trả về JSON thuần chuẩn schema.`;

  const jsonSchemaObj = {
    type: 'object',
    properties: {
      description: { type: 'string' },
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            hanzi: { type: 'string' },
            pinyin: { type: 'string' },
            han_viet: { type: 'string' },
            meaning: { type: 'string' },
            hsk1_anchor: { type: 'string' },
            context_sentence: { type: 'string' },
            context_pinyin: { type: 'string' },
            context_meaning: { type: 'string' },
            memory_tip: { type: 'string' },
          },
          required: [
            'hanzi',
            'pinyin',
            'han_viet',
            'meaning',
            'hsk1_anchor',
            'context_sentence',
            'context_pinyin',
            'context_meaning',
            'memory_tip',
          ],
        },
      },
    },
    required: ['description', 'items'],
  };

  let lastError: unknown = null;

  for (const apiKey of keys) {
    const ai = createGeminiServerClient(apiKey);

    // Primary: Gemini 2.5 Flash / Flash Lite with strict temperature: 0.2 + JSON schema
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
                description: { type: Type.STRING },
                items: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      hanzi: { type: Type.STRING },
                      pinyin: { type: Type.STRING },
                      han_viet: { type: Type.STRING },
                      meaning: { type: Type.STRING },
                      hsk1_anchor: { type: Type.STRING },
                      context_sentence: { type: Type.STRING },
                      context_pinyin: { type: Type.STRING },
                      context_meaning: { type: Type.STRING },
                      memory_tip: { type: Type.STRING },
                    },
                    required: [
                      'hanzi',
                      'pinyin',
                      'han_viet',
                      'meaning',
                      'hsk1_anchor',
                      'context_sentence',
                      'context_pinyin',
                      'context_meaning',
                      'memory_tip',
                    ],
                  },
                },
              },
              required: ['description', 'items'],
            },
          },
        });

        const text = typeof res.text === 'string' ? res.text.trim() : '';
        if (text) {
          const parsed = extractJsonFromModelText(text);
          const items = normalizeGeneratedItems(parsed.items, wordCount);
          if (items.length >= Math.min(6, wordCount)) {
            const description =
              typeof parsed.description === 'string' && parsed.description.trim()
                ? parsed.description.trim()
                : `Bộ ${items.length} từ Biến tấu HSK 1+ cho bối cảnh: ${contextGoal}.`;
            return { description, items };
          }
        }
      } catch (err) {
        lastError = err;
        if (!isRetryableGeminiError(err)) {
          console.warn('[personal-vocab/generate-context] generateContent warning:', err);
        }
      }
    }

    // Fallback: Interactions API (gemini-4-hydrogen, without deprecated temperature)
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: userPrompt,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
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
        const items = normalizeGeneratedItems(parsed.items, wordCount);
        if (items.length >= Math.min(6, wordCount)) {
          const description =
            typeof parsed.description === 'string' && parsed.description.trim()
              ? parsed.description.trim()
              : `Bộ ${items.length} từ Biến tấu HSK 1+ cho bối cảnh: ${contextGoal}.`;
          return { description, items };
        }
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError ?? new Error('Không thể tạo bộ từ vựng bối cảnh AI lúc này.');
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
        error:
          'Tính năng tạo bối cảnh "Biến tấu HSK 1+" bằng Gemini AI dành cho tài khoản VIP & Quản trị viên.',
      },
      { status: 403 }
    );
  }

  let body: { contextGoal?: unknown; wordCount?: unknown } = {};
  try {
    body = (await request.json()) as { contextGoal?: unknown; wordCount?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: 'Dữ liệu gửi lên không hợp lệ.' }, { status: 400 });
  }

  const contextGoal = String(body.contextGoal ?? '').trim().slice(0, 120);
  if (contextGoal.length < 2) {
    return NextResponse.json(
      { ok: false, error: 'Vui lòng nhập bối cảnh mong muốn (ít nhất 2 ký tự).' },
      { status: 400 }
    );
  }

  const rawCount = Number(body.wordCount ?? 12);
  const wordCount: 8 | 12 | 15 = rawCount === 8 ? 8 : rawCount === 15 ? 15 : 12;

  try {
    const result = await generateContextualPackWithGemini(contextGoal, wordCount);
    const slugBase = slugifyVietnamese(contextGoal) || 'boi-canh-rieng';
    return NextResponse.json({
      ok: true,
      contextGoal,
      slug: `ai-${slugBase}`,
      description: result.description,
      items: result.items,
    });
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : 'Gia sư AI tạm bận khi biên soạn bộ từ vựng, vui lòng thử lại sau ít giây.';
    return NextResponse.json({ ok: false, error: msg }, { status: 503 });
  }
}
