import { NextResponse } from 'next/server';
import {
  HSK1_QUESTION_LOOKUP,
  HSK1_SKILL_ORDER,
  buildEmptySkillStats,
  normalizeLearningAnalyticsRecord,
  normalizeSkillStats,
  normalizeWrongQuestionIds,
} from '@/lib/hsk1Analytics';
import type { Hsk1TopicId } from '@/lib/hsk1PremiumData';
import {
  authenticateBearerUser,
  isMissingTableError,
  verifyUserHasHsk1BundleAccess,
} from '@/lib/paymentServer';

export const runtime = 'nodejs';

function isValidTopicId(raw: unknown): raw is Hsk1TopicId {
  return (
    typeof raw === 'string' &&
    (HSK1_SKILL_ORDER as readonly string[]).includes(raw)
  );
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
        error: 'Tính năng Lộ trình Cá nhân hóa chỉ mở khóa cho học viên sở hữu Trọn Bộ HSK 1 (3.0).',
      },
      { status: 403 }
    );
  }

  const { data, error } = await auth.dbClient
    .from('user_learning_analytics')
    .select('*')
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error)) {
      return NextResponse.json({
        ok: true,
        missingTable: true,
        analytics: {
          skill_stats: buildEmptySkillStats(),
          wrong_question_ids: [],
          last_ai_feedback: '',
          last_ai_feedback_at: null,
          updated_at: null,
        },
      });
    }
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    missingTable: false,
    analytics: normalizeLearningAnalyticsRecord(
      (data as Record<string, unknown> | null) ?? null
    ),
  });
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
        error: 'Tính năng Sổ tay lỗi sai chỉ mở khóa cho học viên sở hữu Trọn Bộ HSK 1 (3.0).',
      },
      { status: 403 }
    );
  }

  let body: {
    topicId?: unknown;
    correctCount?: unknown;
    totalCount?: unknown;
    wrongIdsToAdd?: unknown;
    fixedIdsToRemove?: unknown;
  } = {};

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Dữ liệu thống kê không hợp lệ.' },
      { status: 400 }
    );
  }

  const { data: existingRow, error: fetchErr } = await auth.dbClient
    .from('user_learning_analytics')
    .select('*')
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (fetchErr) {
    if (isMissingTableError(fetchErr)) {
      return NextResponse.json(
        {
          ok: false,
          missingTable: true,
          error: 'Chưa khởi tạo bảng user_learning_analytics.',
        },
        { status: 400 }
      );
    }
    return NextResponse.json({ ok: false, error: fetchErr.message }, { status: 500 });
  }

  const current = normalizeLearningAnalyticsRecord(
    (existingRow as Record<string, unknown> | null) ?? null
  );
  const nextStats = normalizeSkillStats(current.skill_stats);

  if (isValidTopicId(body.topicId)) {
    const rawTotal = Math.max(0, Math.min(200, Math.floor(Number(body.totalCount) || 0)));
    const rawCorrect = Math.max(
      0,
      Math.min(rawTotal, Math.floor(Number(body.correctCount) || 0))
    );
    if (rawTotal > 0) {
      nextStats[body.topicId] = {
        correct: nextStats[body.topicId].correct + rawCorrect,
        total: nextStats[body.topicId].total + rawTotal,
      };
    }
  }

  const wrongSet = new Set<string>(current.wrong_question_ids);
  if (Array.isArray(body.fixedIdsToRemove)) {
    for (const id of body.fixedIdsToRemove) {
      if (typeof id === 'string') {
        wrongSet.delete(id.trim());
      }
    }
  }
  if (Array.isArray(body.wrongIdsToAdd)) {
    for (const id of body.wrongIdsToAdd) {
      if (typeof id !== 'string') continue;
      const trimmed = id.trim();
      if (trimmed && HSK1_QUESTION_LOOKUP[trimmed]) {
        wrongSet.add(trimmed);
      }
    }
  }

  const nextWrongIds = normalizeWrongQuestionIds(Array.from(wrongSet));
  const nowIso = new Date().toISOString();

  const { data: savedRow, error: upsertErr } = await auth.dbClient
    .from('user_learning_analytics')
    .upsert(
      {
        user_id: auth.user.id,
        skill_stats: nextStats,
        wrong_question_ids: nextWrongIds,
        last_ai_feedback: current.last_ai_feedback,
        last_ai_feedback_at: current.last_ai_feedback_at,
        updated_at: nowIso,
      },
      { onConflict: 'user_id' }
    )
    .select('*')
    .single();

  if (upsertErr) {
    return NextResponse.json({ ok: false, error: upsertErr.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    missingTable: false,
    analytics: normalizeLearningAnalyticsRecord(
      savedRow as Record<string, unknown>
    ),
  });
}
