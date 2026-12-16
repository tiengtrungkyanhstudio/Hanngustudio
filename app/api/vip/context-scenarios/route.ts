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
import {
  VIP_CONTEXT_MAP,
  buildCustomContextKey,
  isPresetVipContextKey,
  type VipContextScenarioRecord,
  type VipRoleplayScript,
  type VipScenarioExercise,
  type VipScenarioVocabItem,
} from '@/lib/vipContexts';

export const runtime = 'nodejs';

function normalizeVocabItems(raw: unknown): VipScenarioVocabItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(0, 12)
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `v-${idx + 1}`,
      hanzi: String(item.hanzi ?? '').trim(),
      pinyin: String(item.pinyin ?? '').trim(),
      meaning: String(item.meaning ?? '').trim(),
      usageNote: String(item.usageNote ?? '').trim(),
      categoryTag: String(item.categoryTag ?? 'Thực chiến').trim(),
    }))
    .filter((item) => item.hanzi.length > 0 && item.meaning.length > 0);
}

function normalizeExercises(raw: unknown): VipScenarioExercise[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(0, 6)
    .map((item, idx): VipScenarioExercise => {
      const kind: VipScenarioExercise['kind'] =
        item.kind === 'sentence_order' ? 'sentence_order' : 'multiple_choice';
      const options = Array.isArray(item.options)
        ? item.options.map((o) => String(o ?? '').trim()).filter(Boolean).slice(0, 4)
        : [];
      const wordTiles = Array.isArray(item.wordTiles)
        ? item.wordTiles.map((t) => String(t ?? '').trim()).filter(Boolean)
        : [];
      return {
        id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `ex-${idx + 1}`,
        kind,
        prompt: String(item.prompt ?? '').trim(),
        audioText: String(item.audioText ?? '').trim(),
        audioPinyin: String(item.audioPinyin ?? '').trim(),
        options,
        wordTiles,
        correctAnswer: String(item.correctAnswer ?? '').trim(),
        correctPinyin: String(item.correctPinyin ?? '').trim(),
        explanation: String(item.explanation ?? '').trim(),
      };
    })
    .filter(
      (ex) =>
        ex.prompt.length > 0 &&
        ex.correctAnswer.length > 0 &&
        ((ex.kind === 'multiple_choice' && ex.options.length >= 2) ||
          (ex.kind === 'sentence_order' && ex.wordTiles.length >= 2))
    );
}

function normalizeRoleplayScript(
  raw: unknown,
  fallbackTitle: string,
  fallbackPersona: string
): VipRoleplayScript {
  const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    setting:
      typeof rec.setting === 'string' && rec.setting.trim()
        ? rec.setting.trim()
        : `Bối cảnh giao tiếp thực tế: ${fallbackTitle}`,
    aiRoleTitle:
      typeof rec.aiRoleTitle === 'string' && rec.aiRoleTitle.trim()
        ? rec.aiRoleTitle.trim()
        : fallbackPersona,
    userRoleTitle:
      typeof rec.userRoleTitle === 'string' && rec.userRoleTitle.trim()
        ? rec.userRoleTitle.trim()
        : 'Nhân sự / Người học tiếng Trung',
    starterHanzi:
      typeof rec.starterHanzi === 'string' && rec.starterHanzi.trim()
        ? rec.starterHanzi.trim()
        : '你好！请问今天工作安排好了吗？',
    starterPinyin:
      typeof rec.starterPinyin === 'string' && rec.starterPinyin.trim()
        ? rec.starterPinyin.trim()
        : 'Nǐhǎo! Qǐngwèn jīntiān gōngzuò ānpái hǎo le ma?',
    starterMeaning:
      typeof rec.starterMeaning === 'string' && rec.starterMeaning.trim()
        ? rec.starterMeaning.trim()
        : 'Chào bạn! Xin hỏi công việc hôm nay đã sắp xếp xong chưa?',
    suggestedReplyHanzi:
      typeof rec.suggestedReplyHanzi === 'string' && rec.suggestedReplyHanzi.trim()
        ? rec.suggestedReplyHanzi.trim()
        : '你好，我已经准备好了。',
    suggestedReplyPinyin:
      typeof rec.suggestedReplyPinyin === 'string' && rec.suggestedReplyPinyin.trim()
        ? rec.suggestedReplyPinyin.trim()
        : 'Nǐhǎo, wǒ yǐjīng zhǔnbèi hǎo le.',
    suggestedReplyMeaning:
      typeof rec.suggestedReplyMeaning === 'string' && rec.suggestedReplyMeaning.trim()
        ? rec.suggestedReplyMeaning.trim()
        : 'Chào anh/chị, tôi đã chuẩn bị xong rồi ạ.',
    turnsGoal: 4,
    missionTip:
      typeof rec.missionTip === 'string' && rec.missionTip.trim()
        ? rec.missionTip.trim()
        : 'Hãy bấm giữ hoặc nhấn Thu âm trả lời bằng tiếng Trung tự nhiên, AI sẽ chấm ngữ âm Bắc Kinh và đối đáp tiếp 3–4 lượt.',
  };
}

async function generateScenarioWithGemini(
  contextKey: string,
  contextTitle: string,
  persona: string,
  foundationLevel: string
): Promise<{
  vocab_items: VipScenarioVocabItem[];
  exercises: VipScenarioExercise[];
  roleplay_script: VipRoleplayScript;
}> {
  const keys = getRotatedGeminiKeys();
  if (keys.length === 0) {
    throw new Error('Máy chủ chưa cấu hình GEMINI_API_KEY để tạo nội dung thực chiến AI.');
  }

  const levelHint =
    foundationLevel === 'zero'
      ? 'Người học mới bắt đầu từ số 0: ưu tiên câu ngắn, từ thông dụng, Pinyin cực rõ, dễ bật miệng ngay.'
      : foundationLevel === 'basic_pinyin'
      ? 'Người học đã biết Pinyin cơ bản: dùng mẫu câu giao tiếp thực tế chuẩn công việc/đời sống, ngắn gọn và tự nhiên.'
      : 'Người học đã có nền HSK 1: tăng độ thực chiến và phản xạ xử lý tình huống tự nhiên như người bản xứ.';

  const systemInstruction = `Bạn là Chuyên gia đào tạo tiếng Trung Phổ thông (chuẩn Bắc Kinh) thực chiến cho người Việt tại Hán Ngữ Studio.
Hãy biên soạn bộ bài học thực chiến cho ngữ cảnh "${contextTitle}" (${levelHint}).
YÊU CẦU BẮT BUỘC:
1. Tất cả chữ Hán phải dùng Giản thể chuẩn Bắc Kinh, Pinyin có dấu thanh điệu chuẩn xác và viết hoa đầu câu hợp lý.
2. vocab_items: Đúng 12 mục gồm kết hợp từ khóa chuyên ngành quan trọng và câu cửa miệng dùng ngay tại nơi làm việc/đời sống.
3. exercises: Đúng 6 bài tập tình huống thực tế:
   - 4 câu đầu tiên kind = "multiple_choice": tình huống nghe sếp/khách/đồng nghiệp nói một câu ngắn (audioText, audioPinyin) và chọn 1 trong 4 câu đáp lại/xử lý đúng bằng tiếng Trung (options có 4 lựa chọn chữ Hán kèm nghĩa hoặc chữ Hán súc tích, correctAnswer khớp chính xác 1 phần tử trong options).
   - 2 câu cuối cùng kind = "sentence_order": ghép các mảnh từ (wordTiles gồm 4–7 cụm chữ Hán ngắn) thành 1 câu báo cáo/giao tiếp chuẩn xác (correctAnswer là chuỗi ghép liền các wordTiles đúng thứ tự, không thừa ký tự ngoài wordTiles).
4. roleplay_script: 1 kịch bản nhập vai 3–4 lượt đối đáp giữa ${persona} (aiRoleTitle) và người học (userRoleTitle), kèm câu mở đầu tự nhiên (starterHanzi/Pinyin/Meaning) và câu gợi ý trả lời cho lượt đầu (suggestedReplyHanzi/Pinyin/Meaning).`;

  const userPrompt = `Tạo bộ nội dung thực chiến cho context_key="${contextKey}", chủ đề="${contextTitle}". Trả về JSON thuần theo đúng schema.`;

  const jsonSchema = {
    type: 'object',
    properties: {
      vocab_items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            hanzi: { type: 'string' },
            pinyin: { type: 'string' },
            meaning: { type: 'string' },
            usageNote: { type: 'string' },
            categoryTag: { type: 'string' },
          },
          required: ['id', 'hanzi', 'pinyin', 'meaning', 'usageNote', 'categoryTag'],
        },
      },
      exercises: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            kind: { type: 'string', enum: ['multiple_choice', 'sentence_order'] },
            prompt: { type: 'string' },
            audioText: { type: 'string' },
            audioPinyin: { type: 'string' },
            options: { type: 'array', items: { type: 'string' } },
            wordTiles: { type: 'array', items: { type: 'string' } },
            correctAnswer: { type: 'string' },
            correctPinyin: { type: 'string' },
            explanation: { type: 'string' },
          },
          required: [
            'id',
            'kind',
            'prompt',
            'audioText',
            'audioPinyin',
            'options',
            'wordTiles',
            'correctAnswer',
            'correctPinyin',
            'explanation',
          ],
        },
      },
      roleplay_script: {
        type: 'object',
        properties: {
          setting: { type: 'string' },
          aiRoleTitle: { type: 'string' },
          userRoleTitle: { type: 'string' },
          starterHanzi: { type: 'string' },
          starterPinyin: { type: 'string' },
          starterMeaning: { type: 'string' },
          suggestedReplyHanzi: { type: 'string' },
          suggestedReplyPinyin: { type: 'string' },
          suggestedReplyMeaning: { type: 'string' },
          missionTip: { type: 'string' },
        },
        required: [
          'setting',
          'aiRoleTitle',
          'userRoleTitle',
          'starterHanzi',
          'starterPinyin',
          'starterMeaning',
          'suggestedReplyHanzi',
          'suggestedReplyPinyin',
          'suggestedReplyMeaning',
          'missionTip',
        ],
      },
    },
    required: ['vocab_items', 'exercises', 'roleplay_script'],
  };

  let lastError: unknown = null;

  for (const apiKey of keys) {
    const ai = createGeminiServerClient(apiKey);

    // Primary: Interactions API (gemini-4-hydrogen) with response_format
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
          schema: jsonSchema,
        } as unknown as Record<string, unknown>,
        store: false,
      });

      const out = typeof interaction.output_text === 'string' ? interaction.output_text.trim() : '';
      if (out) {
        const parsed = extractJsonFromModelText(out);
        const vocab_items = normalizeVocabItems(parsed.vocab_items);
        const exercises = normalizeExercises(parsed.exercises);
        const roleplay_script = normalizeRoleplayScript(
          parsed.roleplay_script,
          contextTitle,
          persona
        );
        if (vocab_items.length >= 6 && exercises.length >= 4) {
          return { vocab_items, exercises, roleplay_script };
        }
      }
    } catch (err) {
      lastError = err;
      if (!isRetryableGeminiError(err)) {
        // Still allow fallback models if schema formatting differed slightly
        console.warn('[vip/context-scenarios] Primary interaction fallback:', err);
      }
    }

    // Fallback: generateContent on Gemini 2.5 Flash / Flash Lite
    for (const model of ['gemini-2.5-flash', 'gemini-2.5-flash-lite'] as const) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents: userPrompt,
          config: {
            systemInstruction,
            temperature: 0.4,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                vocab_items: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      hanzi: { type: Type.STRING },
                      pinyin: { type: Type.STRING },
                      meaning: { type: Type.STRING },
                      usageNote: { type: Type.STRING },
                      categoryTag: { type: Type.STRING },
                    },
                    required: ['id', 'hanzi', 'pinyin', 'meaning', 'usageNote', 'categoryTag'],
                  },
                },
                exercises: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      kind: { type: Type.STRING },
                      prompt: { type: Type.STRING },
                      audioText: { type: Type.STRING },
                      audioPinyin: { type: Type.STRING },
                      options: { type: Type.ARRAY, items: { type: Type.STRING } },
                      wordTiles: { type: Type.ARRAY, items: { type: Type.STRING } },
                      correctAnswer: { type: Type.STRING },
                      correctPinyin: { type: Type.STRING },
                      explanation: { type: Type.STRING },
                    },
                    required: [
                      'id',
                      'kind',
                      'prompt',
                      'audioText',
                      'audioPinyin',
                      'options',
                      'wordTiles',
                      'correctAnswer',
                      'correctPinyin',
                      'explanation',
                    ],
                  },
                },
                roleplay_script: {
                  type: Type.OBJECT,
                  properties: {
                    setting: { type: Type.STRING },
                    aiRoleTitle: { type: Type.STRING },
                    userRoleTitle: { type: Type.STRING },
                    starterHanzi: { type: Type.STRING },
                    starterPinyin: { type: Type.STRING },
                    starterMeaning: { type: Type.STRING },
                    suggestedReplyHanzi: { type: Type.STRING },
                    suggestedReplyPinyin: { type: Type.STRING },
                    suggestedReplyMeaning: { type: Type.STRING },
                    missionTip: { type: Type.STRING },
                  },
                  required: [
                    'setting',
                    'aiRoleTitle',
                    'userRoleTitle',
                    'starterHanzi',
                    'starterPinyin',
                    'starterMeaning',
                    'suggestedReplyHanzi',
                    'suggestedReplyPinyin',
                    'suggestedReplyMeaning',
                    'missionTip',
                  ],
                },
              },
              required: ['vocab_items', 'exercises', 'roleplay_script'],
            },
          },
        });
        const text = typeof res.text === 'string' ? res.text.trim() : '';
        if (text) {
          const parsed = extractJsonFromModelText(text);
          const vocab_items = normalizeVocabItems(parsed.vocab_items);
          const exercises = normalizeExercises(parsed.exercises);
          const roleplay_script = normalizeRoleplayScript(
            parsed.roleplay_script,
            contextTitle,
            persona
          );
          if (vocab_items.length >= 6 && exercises.length >= 4) {
            return { vocab_items, exercises, roleplay_script };
          }
        }
      } catch (err) {
        lastError = err;
        if (!isRetryableGeminiError(err)) throw err;
      }
    }
  }

  throw lastError ?? new Error('Không thể tạo kịch bản thực chiến lúc này.');
}

export async function GET(request: Request) {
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
        error: 'Khu vực Thực chiến Ngành nghề VIP chỉ mở khóa cho học viên sở hữu Trọn Bộ HSK 1 (3.0).',
      },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawContextKey = (searchParams.get('contextKey') ?? '').trim();
  const rawCustomGoal = (searchParams.get('customGoal') ?? '').trim().slice(0, 120);
  const foundationLevel = (searchParams.get('foundationLevel') ?? 'zero').trim();
  const forceRefresh = searchParams.get('refresh') === '1' && auth.isAdmin;

  let resolvedKey = '';
  let contextTitle = '';
  let persona = 'Đối tác người Trung Quốc bản xứ';
  let isCustom = false;

  if (isPresetVipContextKey(rawContextKey)) {
    const meta = VIP_CONTEXT_MAP[rawContextKey];
    resolvedKey = meta.key;
    contextTitle = meta.title;
    persona = meta.roleplayPersona;
    isCustom = false;
  } else if (rawCustomGoal || rawContextKey.startsWith('custom:')) {
    const goalLabel = rawCustomGoal || rawContextKey.replace(/^custom:/, '').replace(/-/g, ' ');
    resolvedKey = buildCustomContextKey(goalLabel);
    if (!resolvedKey) {
      return NextResponse.json(
        { ok: false, error: 'Chủ đề thực chiến tùy chỉnh chưa hợp lệ.' },
        { status: 400 }
      );
    }
    contextTitle = goalLabel;
    persona = `Quản lý / Khách hàng trong lĩnh vực ${goalLabel}`;
    isCustom = true;
  } else {
    return NextResponse.json(
      { ok: false, error: 'Thiếu mã ngữ cảnh thực chiến hợp lệ.' },
      { status: 400 }
    );
  }

  let missingTable = false;

  // 1. Check Supabase cache first
  if (!forceRefresh) {
    const { data: cachedRow, error: cacheErr } = await auth.dbClient
      .from('vip_context_scenarios')
      .select('*')
      .eq('context_key', resolvedKey)
      .maybeSingle();

    if (cacheErr) {
      if (isMissingTableError(cacheErr)) {
        missingTable = true;
      } else {
        return NextResponse.json({ ok: false, error: cacheErr.message }, { status: 500 });
      }
    } else if (cachedRow) {
      const vocab = normalizeVocabItems(cachedRow.vocab_items);
      const exercises = normalizeExercises(cachedRow.exercises);
      if (vocab.length >= 8 && exercises.length >= 4) {
        const scenario: VipContextScenarioRecord = {
          context_key: String(cachedRow.context_key),
          title: String(cachedRow.title || contextTitle),
          is_custom: Boolean(cachedRow.is_custom),
          vocab_items: vocab,
          exercises,
          roleplay_script: normalizeRoleplayScript(
            cachedRow.roleplay_script,
            contextTitle,
            persona
          ),
          updated_at:
            typeof cachedRow.updated_at === 'string' ? cachedRow.updated_at : null,
        };
        return NextResponse.json({ ok: true, cached: true, missingTable: false, scenario });
      }
    }
  }

  // 2. Not cached -> generate via Gemini AI server-side
  let generated: {
    vocab_items: VipScenarioVocabItem[];
    exercises: VipScenarioExercise[];
    roleplay_script: VipRoleplayScript;
  };
  try {
    generated = await generateScenarioWithGemini(
      resolvedKey,
      contextTitle,
      persona,
      foundationLevel
    );
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : 'Gia sư AI tạm bận khi biên soạn bài thực chiến, vui lòng thử lại sau vài giây.';
    return NextResponse.json({ ok: false, error: msg }, { status: 503 });
  }

  const nowIso = new Date().toISOString();
  const scenarioRecord: VipContextScenarioRecord = {
    context_key: resolvedKey,
    title: contextTitle,
    is_custom: isCustom,
    vocab_items: generated.vocab_items,
    exercises: generated.exercises,
    roleplay_script: generated.roleplay_script,
    updated_at: nowIso,
  };

  // 3. Save to vip_context_scenarios for fast shared cache
  if (!missingTable) {
    try {
      const { error: saveErr } = await auth.dbClient
        .from('vip_context_scenarios')
        .upsert(
          {
            context_key: scenarioRecord.context_key,
            title: scenarioRecord.title,
            is_custom: scenarioRecord.is_custom,
            vocab_items: scenarioRecord.vocab_items,
            exercises: scenarioRecord.exercises,
            roleplay_script: scenarioRecord.roleplay_script,
            updated_at: nowIso,
          },
          { onConflict: 'context_key' }
        );

      if (saveErr && isMissingTableError(saveErr)) {
        missingTable = true;
      }
    } catch {
      // Non-fatal: still return generated scenario to the learner
    }
  }

  return NextResponse.json({
    ok: true,
    cached: false,
    missingTable,
    scenario: scenarioRecord,
  });
}
