import { t } from '../i18n';
import {
  diffDaysIso,
  formatFrenchTodayDate,
  formatFrenchWeekdayShortDate,
  normalizeDateStr,
  todayStr,
  tomorrowStr,
} from '../lib/dates';
import type { Exam, Profile, Task } from '../types/database';
import type { PushNotificationsState } from '../hooks/usePushNotifications';
import {
  BellIcon,
  CalendarIcon,
  ChevronRightIcon,
  TargetIcon,
} from '../components/icons/Icons';
import { ErrorState, LoadingState } from '../components/common/StateViews';
import { TaskCard } from '../components/tasks/TaskCard';
import { OnboardingCard } from '../components/onboarding/OnboardingCard';

interface LyoumPageProps {
  profile: Profile | null;
  tasks: Task[];
  nextExam: Exam | null;
  loading: boolean;
  error: string | null;
  isStandalone: boolean;
  canPromptInstall: boolean;
  installing: boolean;
  onPromptInstall: () => Promise<void>;
  push: PushNotificationsState;
  onRetry: () => void;
  onGoToDevoirs: () => void;
  onGoToExamens: () => void;
  onToggleTask: (taskId: string) => void;
  onEditTask: (task: Task) => void;
  onOpenQuickAdd: () => void;
}

export function LyoumPage({
  profile,
  tasks,
  nextExam,
  loading,
  error,
  isStandalone,
  canPromptInstall,
  installing,
  onPromptInstall,
  push,
  onRetry,
  onGoToDevoirs,
  onGoToExamens,
  onToggleTask,
  onEditTask,
  onOpenQuickAdd,
}: LyoumPageProps) {
  const timezone = profile?.timezone || 'Africa/Casablanca';
  const todayIso = todayStr(timezone);
  const tomorrowIso = tomorrowStr(timezone);
  const firstName = profile?.first_name?.trim() || t.lyoum.defaultStudentName;

  const todayTasks = tasks.filter(
    (task) => normalizeDateStr(task.due_date) === todayIso,
  );
  const todayDoneCount = todayTasks.filter((task) => task.done).length;
  const todayTotalCount = todayTasks.length;

  const visibleHomeTasks = tasks
    .filter((task) => {
      const due = normalizeDateStr(task.due_date);
      return (!task.done && due <= todayIso) || (task.done && due === todayIso);
    })
    .sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      return normalizeDateStr(a.due_date).localeCompare(normalizeDateStr(b.due_date));
    });

  const upcomingTasks = tasks
    .filter((task) => !task.done && normalizeDateStr(task.due_date) > todayIso)
    .sort((a, b) => {
      const dateCmp = normalizeDateStr(a.due_date).localeCompare(
        normalizeDateStr(b.due_date),
      );
      return dateCmp !== 0 ? dateCmp : a.created_at.localeCompare(b.created_at);
    })
    .slice(0, 3);

  const formatUpcomingDayLabel = (dueDate: string) =>
    normalizeDateStr(dueDate) === tomorrowIso
      ? t.lyoum.dayLabelTomorrow
      : formatFrenchWeekdayShortDate(dueDate);

  const daysUntilExam = nextExam ? diffDaysIso(nextExam.exam_date, todayIso) : null;
  const nextExamSubject = nextExam?.subject?.name ?? '';

  return (
    <div className="space-y-6">
      <section className="pt-1">
        <div className="flex items-center gap-1.5 text-[13px] font-medium text-app-muted">
          <CalendarIcon className="w-3.5 h-3.5 shrink-0" />
          <p>{formatFrenchTodayDate(timezone)}</p>
        </div>
        <h1 className="mt-1 text-[26px] font-bold tracking-tight text-app-ink leading-tight">
          {t.lyoum.greeting(firstName)}
        </h1>
        <p className="mt-1 text-sm text-app-muted">{t.lyoum.encouragement}</p>
      </section>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} />
      ) : (
        <>
          {profile?.status === 'approved' && (
            <OnboardingCard
              isStandalone={isStandalone}
              canPromptInstall={canPromptInstall}
              installing={installing}
              onPromptInstall={onPromptInstall}
              push={push}
            />
          )}

          <section
            aria-label={t.lyoum.dailyGoalTitle}
            className="rounded-[22px] bg-app-ink text-white p-5 flex items-center justify-between"
          >
            <div>
              <div className="flex items-center gap-2">
                <TargetIcon className="w-4 h-4 text-app-amber" />
                <span className="text-xs font-medium text-white/75">
                  {t.lyoum.dailyGoalTitle}
                </span>
              </div>
              <p className="mt-2 text-[24px] font-bold tracking-tight leading-none">
                {todayTotalCount > 0
                  ? t.lyoum.dailyGoalProgress(todayDoneCount, todayTotalCount)
                  : t.lyoum.dailyGoalEmpty}
              </p>
            </div>

            {todayTotalCount > 0 && (
              <div className="text-right">
                <span className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-3 rounded-full bg-white/10 text-sm font-semibold text-white">
                  {Math.round((todayDoneCount / todayTotalCount) * 100)}%
                </span>
              </div>
            )}
          </section>

          <section aria-labelledby="today-tasks-heading" className="space-y-3">
            <SectionHeader
              headingId="today-tasks-heading"
              title={t.lyoum.todayTasksTitle}
              actionLabel={t.lyoum.seeAll}
              onAction={onGoToDevoirs}
            />

            {visibleHomeTasks.length === 0 ? (
              <div className="rounded-[18px] bg-white border border-app-border p-5 text-center">
                <p className="text-sm text-app-muted">{t.lyoum.todayTasksEmpty}</p>
                <button
                  type="button"
                  onClick={onOpenQuickAdd}
                  className="mt-3 min-h-[44px] px-4 rounded-full bg-app-ink text-white text-xs font-semibold active:scale-95 transition"
                >
                  {t.lyoum.todayTasksEmptyAction}
                </button>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {visibleHomeTasks.map((task) => {
                  const isOverdue = !task.done && normalizeDateStr(task.due_date) < todayIso;
                  return (
                    <li key={task.id}>
                      <TaskCard
                        task={task}
                        isOverdue={isOverdue}
                        onToggle={onToggleTask}
                        onEdit={onEditTask}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {upcomingTasks.length > 0 && (
            <section aria-labelledby="upcoming-tasks-heading" className="space-y-3">
              <SectionHeader
                headingId="upcoming-tasks-heading"
                title={t.lyoum.upcomingTasksTitle}
                actionLabel={t.lyoum.seeAll}
                onAction={onGoToDevoirs}
              />

              <ul className="space-y-2.5">
                {upcomingTasks.map((task) => (
                  <li key={task.id}>
                    <TaskCard
                      task={task}
                      dayLabel={formatUpcomingDayLabel(task.due_date)}
                      onToggle={onToggleTask}
                      onEdit={onEditTask}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {nextExam && daysUntilExam !== null && daysUntilExam >= 0 && (
            <button
              type="button"
              onClick={onGoToExamens}
              aria-label={t.lyoum.reminderCardTitle}
              className="w-full text-left rounded-[18px] bg-app-cream border border-[#F2E3C6] p-4 flex items-center gap-3 active:scale-[0.99] transition"
            >
              <div className="w-9 h-9 rounded-full bg-white/80 flex items-center justify-center shrink-0 text-app-amber">
                <BellIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-app-ink/70 uppercase tracking-wide">
                  {t.lyoum.reminderCardTitle}
                </p>
                <p className="mt-0.5 text-[15px] font-semibold text-app-ink">
                  {t.lyoum.reminderExamLine(nextExamSubject, daysUntilExam)}
                </p>
              </div>
              <ChevronRightIcon className="w-4 h-4 text-app-ink/50 shrink-0" />
            </button>
          )}
        </>
      )}
    </div>
  );
}

function SectionHeader({
  headingId,
  title,
  actionLabel,
  onAction,
}: {
  headingId: string;
  title: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="flex items-center justify-between">
      <h2 id={headingId} className="text-[17px] font-bold tracking-tight text-app-ink">
        {title}
      </h2>
      <button
        type="button"
        onClick={onAction}
        className="min-h-[44px] px-2 -mr-2 text-sm font-semibold text-app-muted hover:text-app-ink inline-flex items-center gap-0.5 transition"
      >
        <span>{actionLabel}</span>
        <ChevronRightIcon className="w-4 h-4" />
      </button>
    </div>
  );
}
