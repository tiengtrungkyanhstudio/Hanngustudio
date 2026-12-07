import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  analyzeChineseGrammarRules,
  type GrammarAnalysisResult,
  type GrammarIssueItem,
} from '@/lib/chineseGrammarRules';
import { getToneMarkedPinyin } from '@/lib/pronunciationGrader';

export const runtime = 'nodejs';

const MAX_INPUT_CHARS = 400;
const HANZI_DETECT_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf]/;

function sanitizeInputSentence(raw: string): string {
  return raw
    .replace(/[\x00-\x1F\x7F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_INPUT_CHARS);
}

interface GeminiGrammarPayload {
  isCorrect?: boolean;
  correctedText?: string;
  vietnameseMeaning?: string;
  issues?: Array<{
    ruleName?: string;
    segment?: string;
    suggestion?: string;
    explanation?: string;
  }>;
  naturalAlternative?: {
    hanzi?: string;
    meaning?: string;
    note?: string;
  };
}

async function analyzeWithGemini(
  cleanText: string,
  ruleBaseline: GrammarAnalysisResult
): Promise<GrammarAnalysisResult | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const ruleHints =
    ruleBaseline.issues.length > 0
      ? `Rule-engine preliminary findings: ${ruleBaseline.issues
          .map((it) => `${it.ruleName} (${it.segment} -> ${it.suggestion})`)
          .join('; ')}.`
      : 'Rule-engine preliminary findings: no obvious structural errors detected.';

  const systemInstruction = [
    'Bạn là giáo viên tiếng Trung Quốc bản xứ Bắc Kinh (chuyên đào tạo HSK 1–6 cho người Việt).',
    'Nhiệm vụ: Phân tích câu tiếng Trung do học viên Việt Nam nhập, sửa lỗi ngữ pháp/dùng từ/trật tự từ nếu có, dịch nghĩa tiếng Việt tự nhiên chính xác, giải thích ngắn gọn rõ ràng bằng tiếng Việt, và đề xuất 1 cách nói tự nhiên hơn của người Bắc Kinh.',
    'Lưu ý các lỗi đặc trưng của người Việt: thừa 是 trước tính từ có phó từ mức độ, đặt trạng ngữ thời gian/địa điểm sau động từ, thiếu lượng từ, nhầm 二 và 两, dùng 很 trong câu 比, nhầm 有点儿 và 一点儿, thiếu trợ từ ngữ khí.',
    'Trả về JSON đúng schema được yêu cầu. Không thêm markdown hoặc giải thích ngoài JSON.',
  ].join(' ');

  const prompt = [
    `Câu học viên nhập: "${cleanText}"`,
    ruleHints,
    'Hãy đánh giá xem câu này đã chuẩn ngữ pháp và tự nhiên chưa, chỉnh sửa nếu cần, giải thích chi tiết bằng tiếng Việt và đưa ra 1 câu tự nhiên hơn theo giọng Bắc Kinh.',
  ].join('\n');

  const geminiPromise = ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isCorrect: {
            type: Type.BOOLEAN,
            description: 'true nếu câu đã chuẩn ngữ pháp và tự nhiên, false nếu cần chỉnh sửa.',
          },
          correctedText: {
            type: Type.STRING,
            description: 'Câu chữ Hán Giản thể đã chỉnh sửa chuẩn ngữ pháp.',
          },
          vietnameseMeaning: {
            type: Type.STRING,
            description: 'Dịch nghĩa tiếng Việt tự nhiên, sát nghĩa của câu chuẩn.',
          },
          issues: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                ruleName: { type: Type.STRING },
                segment: { type: Type.STRING },
                suggestion: { type: Type.STRING },
                explanation: { type: Type.STRING },
              },
            },
            description: 'Danh sách các điểm ngữ pháp cần sửa (rỗng nếu câu đã chuẩn).',
          },
          naturalAlternative: {
            type: Type.OBJECT,
            properties: {
              hanzi: {
                type: Type.STRING,
                description: 'Một cách diễn đạt tự nhiên hơn kiểu người Bắc Kinh.',
              },
              meaning: {
                type: Type.STRING,
                description: 'Nghĩa tiếng Việt của câu gợi ý tự nhiên.',
              },
              note: {
                type: Type.STRING,
                description: 'Ghi chú ngắn gọn vì sao cách nói này tự nhiên hơn.',
              },
            },
          },
        },
      },
    },
  });

  const timeoutPromise = new Promise<null>((resolve) => {
    setTimeout(() => resolve(null), 9000);
  });

  const response = await Promise.race([geminiPromise, timeoutPromise]);
  if (!response || !response.text) {
    return null;
  }

  let parsed: GeminiGrammarPayload;
  try {
    parsed = JSON.parse(response.text.trim()) as GeminiGrammarPayload;
  } catch {
    return null;
  }

  const correctedText =
    typeof parsed.correctedText === 'string' && HANZI_DETECT_REGEX.test(parsed.correctedText)
      ? parsed.correctedText.trim()
      : ruleBaseline.correctedText;

  const normalizedIssues: GrammarIssueItem[] = Array.isArray(parsed.issues)
    ? parsed.issues
        .filter(
          (item) =>
            item &&
            typeof item.explanation === 'string' &&
            item.explanation.trim().length > 0
        )
        .slice(0, 6)
        .map((item) => ({
          ruleName: item.ruleName?.trim() || 'Điểm ngữ pháp cần lưu ý',
          segment: item.segment?.trim() || cleanText,
          suggestion: item.suggestion?.trim() || correctedText,
          explanation: item.explanation?.trim() || '',
        }))
    : ruleBaseline.issues;

  const isCorrect =
    typeof parsed.isCorrect === 'boolean'
      ? parsed.isCorrect && normalizedIssues.length === 0
      : normalizedIssues.length === 0;

  const altHanzi =
    parsed.naturalAlternative?.hanzi?.trim() &&
    HANZI_DETECT_REGEX.test(parsed.naturalAlternative.hanzi)
      ? parsed.naturalAlternative.hanzi.trim()
      : ruleBaseline.naturalAlternative.hanzi;

  return {
    isCorrect,
    status: isCorrect ? 'correct' : 'needs_fix',
    originalText: cleanText,
    correctedText,
    correctedPinyin: getToneMarkedPinyin(correctedText),
    vietnameseMeaning:
      parsed.vietnameseMeaning?.trim() || ruleBaseline.vietnameseMeaning,
    issues: normalizedIssues,
    naturalAlternative: {
      hanzi: altHanzi,
      pinyin: getToneMarkedPinyin(altHanzi),
      meaning:
        parsed.naturalAlternative?.meaning?.trim() ||
        ruleBaseline.naturalAlternative.meaning,
      note:
        parsed.naturalAlternative?.note?.trim() ||
        ruleBaseline.naturalAlternative.note,
    },
    source: 'gemini',
  };
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'Dữ liệu gửi lên không hợp lệ.' },
      { status: 400 }
    );
  }

  const rawText =
    body && typeof body === 'object' && 'text' in body && typeof (body as { text: unknown }).text === 'string'
      ? (body as { text: string }).text
      : '';

  const cleanText = sanitizeInputSentence(rawText);
  if (!cleanText || !HANZI_DETECT_REGEX.test(cleanText)) {
    return NextResponse.json(
      {
        error:
          'Vui lòng nhập hoặc nói ít nhất một cụm từ tiếng Trung (chữ Hán) để hệ thống kiểm tra.',
      },
      { status: 400 }
    );
  }

  // Always compute deterministic Chinese grammar rule baseline first
  const ruleBaseline = analyzeChineseGrammarRules(cleanText);

  try {
    const geminiResult = await analyzeWithGemini(cleanText, ruleBaseline);
    if (geminiResult) {
      return NextResponse.json(geminiResult);
    }
  } catch (err) {
    console.warn('Gemini grammar fallback to local rule engine:', err instanceof Error ? err.message : 'unknown');
  }

  return NextResponse.json(ruleBaseline);
}
