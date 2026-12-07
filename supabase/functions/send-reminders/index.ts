import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
import { corsHeaders, jsonResponse, stripWrappingQuotes } from '../_shared/cors.ts';
import {
  sendWebPush,
  validateVapidConfig,
  type PushSubscriptionRecord,
  type VapidConfig,
  type WebPushPayload,
} from '../_shared/webpush.ts';

const APP_NAME = 'Etudia';
const DEFAULT_TIMEZONE = 'Africa/Casablanca';
const EXAM_REMINDER_DAYS = new Set([7, 3, 1]);

interface ProfileInfo {
  timezone: string;
  default_reminder_time: string;
  status: string;
  plan_expires_at: string | null;
}

interface SubjectInfo {
  name: string;
}

interface TaskRow {
  id: string;
  user_id: string;
  title: string;
  due_date: string;
  remind_at: string;
  subject: SubjectInfo | null;
  profile: ProfileInfo | null;
}

interface ExamRow {
  id: string;
  user_id: string;
  exam_date: string;
  chapters: string;
  subject: SubjectInfo | null;
  profile: ProfileInfo | null;
}

function getSkipReason(profile: ProfileInfo | null, nowMs: number): string | null {
  if (!profile) return 'missing_profile';
  if (profile.status !== 'approved') return `status_${profile.status}`;
  if (profile.plan_expires_at !== null) {
    const expiresMs = Date.parse(profile.plan_expires_at);
    if (!Number.isNaN(expiresMs) && expiresMs <= nowMs) {
      return 'plan_expired';
    }
  }
  return null;
}

function normalizeDateStr(value: string): string {
  return value.trim().slice(0, 10);
}

function isoToDayNumber(isoDate: string): number {
  const [rawY, m, d] = normalizeDateStr(isoDate).split('-').map(Number);
  const y = rawY - (m <= 2 ? 1 : 0);
  const era = Math.floor((y >= 0 ? y : y - 399) / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

function dayNumberToIso(dayNum: number): string {
  const z = dayNum + 719468;
  const era = Math.floor((z >= 0 ? z : z - 146096) / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  );
  const yBase = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  const y = yBase + (m <= 2 ? 1 : 0);
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function addDaysIso(isoDate: string, days: number): string {
  return dayNumberToIso(isoToDayNumber(isoDate) + days);
}

function diffDaysIso(targetIso: string, baseIso: string): number {
  return isoToDayNumber(targetIso) - isoToDayNumber(baseIso);
}

function getDateInTimezone(date: Date, timeZone: string): string {
  const safeTz = timeZone || DEFAULT_TIMEZONE;
  const formatWithTz = (tz: string) => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const map = Object.fromEntries(
      parts.filter((p) => p.type !== 'literal').map((p) => [p.type, p.value]),
    );
    return `${map.year}-${map.month}-${map.day}`;
  };

  try {
    return formatWithTz(safeTz);
  } catch {
    return formatWithTz(DEFAULT_TIMEZONE);
  }
}

function getTimeInTimezone(date: Date, timeZone: string): string {
  const safeTz = timeZone || DEFAULT_TIMEZONE;
  const formatWithTz = (tz: string) => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const map = Object.fromEntries(
      parts.filter((p) => p.type !== 'literal').map((p) => [p.type, p.value]),
    );
    const hour = map.hour === '24' ? '00' : map.hour;
    return `${hour}:${map.minute}`;
  };

  try {
    return formatWithTz(safeTz);
  } catch {
    return formatWithTz(DEFAULT_TIMEZONE);
  }
}

const FRENCH_MONTHS_SHORT = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];

const FRENCH_WEEKDAYS_SHORT = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];

function formatShortFrenchDate(isoDate: string): string {
  const clean = normalizeDateStr(isoDate);
  const [, m, d] = clean.split('-').map(Number);
  const dow = (((isoToDayNumber(clean) + 4) % 7) + 7) % 7;
  return `${FRENCH_WEEKDAYS_SHORT[dow]} ${d} ${FRENCH_MONTHS_SHORT[m - 1] ?? ''}`.trim();
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = stripWrappingQuotes(Deno.env.get('SUPABASE_URL'));
    const serviceRoleKey = stripWrappingQuotes(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));

    if (!supabaseUrl) {
      const msg = 'Missing SUPABASE_URL secret on server';
      console.error('[send-reminders]', msg);
      return jsonResponse({ error: msg }, 500);
    }
    if (!serviceRoleKey) {
      const msg = 'Missing SUPABASE_SERVICE_ROLE_KEY secret on server';
      console.error('[send-reminders]', msg);
      return jsonResponse({ error: msg }, 500);
    }

    const url = new URL(req.url);
    let dryRun = url.searchParams.get('dryRun') === 'true';

    if (req.method === 'POST') {
      try {
        const body = await req.json();
        if (body && typeof body === 'object' && body.dryRun === true) {
          dryRun = true;
        }
      } catch {
        // Empty or non-JSON body is valid for scheduled cron invocations.
      }
    }

    const vapid: VapidConfig = {
      publicKey: stripWrappingQuotes(Deno.env.get('VAPID_PUBLIC_KEY')),
      privateKey: stripWrappingQuotes(Deno.env.get('VAPID_PRIVATE_KEY')),
      subject: stripWrappingQuotes(Deno.env.get('VAPID_SUBJECT')),
    };

    if (!dryRun) {
      const vapidError = validateVapidConfig(vapid);
      if (vapidError) {
        console.error('[send-reminders]', vapidError);
        return jsonResponse({ error: vapidError }, 500);
      }
    }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const now = new Date();
  const nowIso = now.toISOString();
  const nowMs = now.getTime();

  // --------------------------------------------------------------------------
  // 1. Fetch due tasks and upcoming exams
  // --------------------------------------------------------------------------
  const { data: dueTasks, error: tasksErr } = await supabaseAdmin
    .from('tasks')
    .select(
      'id, user_id, title, due_date, remind_at, subject:subjects(name), profile:profiles(timezone, default_reminder_time, status, plan_expires_at)',
    )
    .eq('done', false)
    .not('remind_at', 'is', null)
    .is('reminded_at', null)
    .lte('remind_at', nowIso);

  if (tasksErr) {
    console.error('[send-reminders] tasks query error:', tasksErr);
    return jsonResponse({ error: tasksErr.message }, 500);
  }

  const utcToday = getDateInTimezone(now, 'UTC');
  const windowStart = addDaysIso(utcToday, -1);
  const windowEnd = addDaysIso(utcToday, 8);

  const { data: candidateExams, error: examsErr } = await supabaseAdmin
    .from('exams')
    .select(
      'id, user_id, exam_date, chapters, subject:subjects(name), profile:profiles(timezone, default_reminder_time, status, plan_expires_at)',
    )
    .gte('exam_date', windowStart)
    .lte('exam_date', windowEnd);

  if (examsErr) {
    console.error('[send-reminders] exams query error:', examsErr);
    return jsonResponse({ error: examsErr.message }, 500);
  }

  const taskList = (dueTasks ?? []) as unknown as TaskRow[];
  const examList = (candidateExams ?? []) as unknown as ExamRow[];

  // Preload push subscriptions for all relevant users in one query.
  const userIds = Array.from(
    new Set([
      ...taskList.map((t) => t.user_id),
      ...examList.map((e) => e.user_id),
    ]),
  );

  const subscriptionsByUser = new Map<string, PushSubscriptionRecord[]>();
  if (userIds.length > 0) {
    const { data: subsData, error: subsErr } = await supabaseAdmin
      .from('push_subscriptions')
      .select('id, user_id, endpoint, p256dh, auth')
      .in('user_id', userIds);

    if (subsErr) {
      console.error('[send-reminders] push_subscriptions query error:', subsErr);
      return jsonResponse({ error: subsErr.message }, 500);
    }

    for (const row of (subsData ?? []) as PushSubscriptionRecord[]) {
      const existing = subscriptionsByUser.get(row.user_id) ?? [];
      existing.push(row);
      subscriptionsByUser.set(row.user_id, existing);
    }
  }

  const expiredSubIds = new Set<string>();
  const deliverToUser = async (
    userId: string,
    payload: WebPushPayload,
  ): Promise<{ sentCount: number; errors: string[] }> => {
    const subs = subscriptionsByUser.get(userId) ?? [];
    let sentCount = 0;
    const errors: string[] = [];

    for (const sub of subs) {
      if (expiredSubIds.has(sub.id)) continue;
      try {
        const res = await sendWebPush(sub, payload, vapid);
        if (res.ok) {
          sentCount += 1;
        } else {
          if (res.expired) {
            expiredSubIds.add(sub.id);
          }
          if (res.error) {
            console.error('[send-reminders] Push failure:', sub.endpoint, res.error);
            errors.push(res.error);
          }
        }
      } catch (pushErr) {
        const msg = pushErr instanceof Error ? pushErr.message : String(pushErr);
        console.error('[send-reminders] sendWebPush threw:', sub.endpoint, pushErr);
        errors.push(msg);
      }
    }

    return { sentCount, errors };
  };

  // --------------------------------------------------------------------------
  // 2. Task Push Reminders
  // --------------------------------------------------------------------------
  const taskResults: Array<Record<string, unknown>> = [];
  const skipped: Array<Record<string, unknown>> = [];

  for (const rawTask of taskList) {
    const profile = rawTask.profile;
    const skipReason = getSkipReason(profile, nowMs);
    if (skipReason || !profile) {
      skipped.push({ type: 'task', id: rawTask.id, reason: skipReason ?? 'missing_profile' });
      continue;
    }

    const subs = subscriptionsByUser.get(rawTask.user_id) ?? [];
    if (subs.length === 0) {
      skipped.push({ type: 'task', id: rawTask.id, reason: 'no_push_subscription' });
      continue;
    }

    const tz = profile.timezone || DEFAULT_TIMEZONE;
    const userToday = getDateInTimezone(now, tz);
    const diffDays = diffDaysIso(rawTask.due_date, userToday);

    const dayLabel =
      diffDays === 1
        ? 'Demain'
        : diffDays === 0
          ? 'Aujourd’hui'
          : diffDays < 0
            ? 'En retard'
            : formatShortFrenchDate(rawTask.due_date);

    const remindDate = new Date(rawTask.remind_at);
    const localTime = Number.isNaN(remindDate.getTime())
      ? profile.default_reminder_time || '18:00'
      : getTimeInTimezone(remindDate, tz);

    const subjectName = rawTask.subject?.name ?? 'Devoir';
    const title = `${dayLabel} ${localTime} · ${subjectName}`;
    const body = rawTask.title;

    if (dryRun) {
      taskResults.push({
        taskId: rawTask.id,
        userId: rawTask.user_id,
        devices: subs.length,
        timezone: tz,
        title,
        body,
        status: 'would_send',
      });
      continue;
    }

    const delivery = await deliverToUser(rawTask.user_id, {
      title,
      body,
      url: '/',
      tag: `task-${rawTask.id}`,
    });

    if (delivery.sentCount === 0) {
      taskResults.push({
        taskId: rawTask.id,
        status: 'error',
        errors: delivery.errors,
      });
      continue;
    }

    const { error: markErr } = await supabaseAdmin
      .from('tasks')
      .update({ reminded_at: nowIso })
      .eq('id', rawTask.id)
      .is('reminded_at', null);

    taskResults.push({
      taskId: rawTask.id,
      sentCount: delivery.sentCount,
      title,
      status: markErr ? 'sent_but_mark_failed' : 'sent',
      ...(markErr ? { error: markErr.message } : {}),
    });
  }

  // --------------------------------------------------------------------------
  // 3. Exam Push Reminders (7, 3, and 1 day before exam_date in user's tz)
  // --------------------------------------------------------------------------
  const examIds = examList.map((e) => e.id);
  const alreadySentSet = new Set<string>();

  if (examIds.length > 0) {
    const { data: sentRows, error: sentErr } = await supabaseAdmin
      .from('exam_reminders_sent')
      .select('exam_id, days_before')
      .in('exam_id', examIds);

    if (sentErr) {
      console.error('[send-reminders] exam_reminders_sent query error:', sentErr);
      return jsonResponse({ error: sentErr.message }, 500);
    }

    for (const row of sentRows ?? []) {
      alreadySentSet.add(`${row.exam_id}:${row.days_before}`);
    }
  }

  const examResults: Array<Record<string, unknown>> = [];

  for (const exam of examList) {
    const profile = exam.profile;
    const skipReason = getSkipReason(profile, nowMs);
    if (skipReason || !profile) {
      skipped.push({ type: 'exam', id: exam.id, reason: skipReason ?? 'missing_profile' });
      continue;
    }

    const tz = profile.timezone || DEFAULT_TIMEZONE;
    const userToday = getDateInTimezone(now, tz);
    const daysBefore = diffDaysIso(exam.exam_date, userToday);

    if (!EXAM_REMINDER_DAYS.has(daysBefore)) {
      continue;
    }

    if (alreadySentSet.has(`${exam.id}:${daysBefore}`)) {
      skipped.push({
        type: 'exam',
        id: exam.id,
        daysBefore,
        reason: 'already_sent',
      });
      continue;
    }

    const subs = subscriptionsByUser.get(exam.user_id) ?? [];
    if (subs.length === 0) {
      skipped.push({
        type: 'exam',
        id: exam.id,
        daysBefore,
        reason: 'no_push_subscription',
      });
      continue;
    }

    const subjectName = exam.subject?.name ?? 'Examen';
    const title =
      daysBefore === 1
        ? `Demain : examen de ${subjectName}`
        : `Examen de ${subjectName} dans ${daysBefore} jours`;

    const chaptersPart = exam.chapters?.trim() ? ` · ${exam.chapters.trim()}` : '';
    const body = `${APP_NAME} — ${formatShortFrenchDate(exam.exam_date)}${chaptersPart}`;

    if (dryRun) {
      examResults.push({
        examId: exam.id,
        userId: exam.user_id,
        devices: subs.length,
        timezone: tz,
        daysBefore,
        title,
        body,
        status: 'would_send',
      });
      continue;
    }

    const delivery = await deliverToUser(exam.user_id, {
      title,
      body,
      url: '/',
      tag: `exam-${exam.id}-${daysBefore}`,
    });

    if (delivery.sentCount === 0) {
      examResults.push({
        examId: exam.id,
        daysBefore,
        status: 'error',
        errors: delivery.errors,
      });
      continue;
    }

    const { error: sentInsertErr } = await supabaseAdmin
      .from('exam_reminders_sent')
      .upsert(
        {
          exam_id: exam.id,
          days_before: daysBefore,
          sent_at: nowIso,
        },
        { onConflict: 'exam_id,days_before', ignoreDuplicates: true },
      );

    examResults.push({
      examId: exam.id,
      daysBefore,
      sentCount: delivery.sentCount,
      title,
      status: sentInsertErr ? 'sent_but_record_failed' : 'sent',
      ...(sentInsertErr ? { error: sentInsertErr.message } : {}),
    });
  }

  // --------------------------------------------------------------------------
  // 4. Delete stale subscriptions (404 or 410)
  // --------------------------------------------------------------------------
  const deletedSubscriptionIds = Array.from(expiredSubIds);
  if (!dryRun && deletedSubscriptionIds.length > 0) {
    await supabaseAdmin
      .from('push_subscriptions')
      .delete()
      .in('id', deletedSubscriptionIds);
  }

  return jsonResponse(
    {
      dryRun,
      now: nowIso,
      tasks: taskResults,
      exams: examResults,
      deletedSubscriptions: deletedSubscriptionIds.length,
      skipped,
    },
    200,
  );
  } catch (err) {
    console.error('[send-reminders] Unhandled exception:', err);
    const msg = err instanceof Error ? err.message : String(err);
    return jsonResponse({ error: `Unhandled server error: ${msg}` }, 500);
  }
});
