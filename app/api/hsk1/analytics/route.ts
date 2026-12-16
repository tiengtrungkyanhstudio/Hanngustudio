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
import {
  normalizeContextProgress,
  normalizeFoundationLevel,
  normalizeSelectedContexts,
} from '@/lib/vipContexts';

export const runtime = 'nodejs';

function isValidTopicId(raw: unknown): raw is Hsk1TopicId {
  return (
    typeof raw === 'string' &&
    (HSK1_SKILL_ORDER as readonly string[]).includes(raw)
  );
}

function isMissingColumnError(err: { code?: string | null; message?: string | null } | null | undefined): boolean {
  if (!err) return false;
  const msg = `${err.code ?? ''} ${err.message ?? ''}`.toLowerCase();
  return err.code === '42703' || err.code === 'PGRST204' || msg.includes('column') || msg.includes('foundation_level');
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
        analytics: normalizeLearningAnalyticsRecord(null),
      });
    }
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  const row = (data as Record<string, unknown> | null) ?? null;
  const missing2StepColumns = Boolean(
    row &&
      (!('foundation_level' in row) ||
        !('selected_contexts' in row) ||
        !('custom_context_goal' in row) ||
        !('context_progress' in row))
  );

  return NextResponse.json({
    ok: true,
    missingTable: false,
    missing2StepColumns,
    analytics: normalizeLearningAnalyticsRecord(row),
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
        error: 'Tính năng Lộ trình Cá nhân hóa chỉ mở khóa cho học viên sở hữu Trọn Bộ HSK 1 (3.0).',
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
    foundationLevel?: unknown;
    selectedContexts?: unknown;
    customContextGoal?: unknown;
    contextProgressUpdate?: unknown;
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
  const nextFoundationLevel =
    body.foundationLevel !== undefined
      ? normalizeFoundationLevel(body.foundationLevel)
      : current.foundation_level;
  const nextSelectedContexts =
    body.selectedContexts !== undefined
      ? normalizeSelectedContexts(body.selectedContexts)
      : current.selected_contexts;
  const nextCustomContextGoal =
    typeof body.customContextGoal === 'string'
      ? body.customContextGoal.trim().slice(0, 120)
      : current.custom_context_goal;

  const nextContextProgress = normalizeContextProgress(current.context_progress);
  if (body.contextProgressUpdate && typeof body.contextProgressUpdate === 'object') {
    const upd = body.contextProgressUpdate as Record<string, unknown>;
    const contextKey = typeof upd.contextKey === 'string' ? upd.contextKey.trim().slice(0, 80) : '';
    if (contextKey) {
      const prev = nextContextProgress[contextKey] ?? {
        completed: 0,
        total: 6,
        bestScore: 0,
        roleplayTurns: 0,
        updatedAt: null,
      };
      const total =
        upd.total !== undefined
          ? Math.max(1, Math.min(100, Math.floor(Number(upd.total) || prev.total || 6)))
          : prev.total;
      const completed =
        upd.completed !== undefined
          ? Math.max(prev.completed, Math.min(total, Math.floor(Number(upd.completed) || 0)))
          : prev.completed;
      const score =
        upd.score !== undefined
          ? Math.max(0, Math.min(100, Math.round(Number(upd.score) || 0)))
          : prev.bestScore;
      const addRoleplayTurns = Math.max(0, Math.min(10, Math.floor(Number(upd.addRoleplayTurns) || 0)));

      nextContextProgress[contextKey] = {
        completed,
        total,
        bestScore: Math.max(prev.bestScore, score),
        roleplayTurns: prev.roleplayTurns + addRoleplayTurns,
        updatedAt: new Date().toISOString(),
      };
    }
  }

  const nowIso = new Date().toISOString();

  const fullPayload = {
    user_id: auth.user.id,
    skill_stats: existingRow ? nextStats : buildEmptySkillStats(),
    wrong_question_ids: nextWrongIds,
    last_ai_feedback: current.last_ai_feedback,
    last_ai_feedback_at: current.last_ai_feedback_at,
    foundation_level: nextFoundationLevel,
    selected_contexts: nextSelectedContexts,
    custom_context_goal: nextCustomContextGoal,
    context_progress: nextContextProgress,
    updated_at: nowIso,
  };

  // Preserve skill_stats updates if existingRow was empty and topicId was provided
  if (!existingRow && isValidTopicId(body.topicId)) {
    fullPayload.skill_stats = nextStats;
  }

  const { data: savedRow, error: upsertErr } = await auth.dbClient
    .from('user_learning_analytics')
    .upsert(fullPayload, { onConflict: 'user_id' })
    .select('*')
    .single();

  if (upsertErr) {
    if (isMissingColumnError(upsertErr)) {
      return NextResponse.json(
        {
          ok: false,
          missing2StepColumns: true,
          error:
            'Bảng user_learning_analytics chưa chạy SQL mở rộng Lộ trình 2 Bước (foundation_level, selected_contexts, custom_context_goal, context_progress).',
        },
        { status: 400 }
      );
    }
    return NextResponse.json({ ok: false, error: upsertErr.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    missingTable: false,
    missing2StepColumns: false,
    analytics: normalizeLearningAnalyticsRecord(
      savedRow as Record<string, unknown>
    ),
  });
}
