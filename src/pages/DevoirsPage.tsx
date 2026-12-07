import { useMemo, useState } from 'react';
import { t } from '../i18n';
import {
  classifyTaskDueDate,
  todayStr,
  type TaskGroupKey,
} from '../lib/dates';
import type { Profile, Task } from '../types/database';
import { ErrorState, LoadingState } from '../components/common/StateViews';
import { TaskCard } from '../components/tasks/TaskCard';
import { SearchIcon, XIcon } from '../components/icons/Icons';

interface DevoirsPageProps {
  profile: Profile | null;
  tasks: Task[];
  loading: boolean;
  error: string | null;
  searchOpen: boolean;
  onCloseSearch: () => void;
  onRetry: () => void;
  onToggleTask: (taskId: string) => void;
  onEditTask: (task: Task) => void;
  onOpenQuickAdd: () => void;
}

const GROUP_ORDER: TaskGroupKey[] = [
  'overdue',
  'today',
  'tomorrow',
  'thisWeek',
  'later',
];

export function DevoirsPage({
  profile,
  tasks,
  loading,
  error,
  searchOpen,
  onCloseSearch,
  onRetry,
  onToggleTask,
  onEditTask,
  onOpenQuickAdd,
}: DevoirsPageProps) {
  const [segment, setSegment] = useState<'todo' | 'done'>('todo');
  const [searchQuery, setSearchQuery] = useState('');

  const timezone = profile?.timezone || 'Africa/Casablanca';
  const todayIso = todayStr(timezone);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredTasks = useMemo(() => {
    if (!normalizedQuery) return tasks;
    return tasks.filter((task) => {
      const titleMatch = task.title.toLowerCase().includes(normalizedQuery);
      const subjectMatch = (task.subject?.name ?? '').toLowerCase().includes(normalizedQuery);
      return titleMatch || subjectMatch;
    });
  }, [tasks, normalizedQuery]);

  const todoTasks = useMemo(
    () => filteredTasks.filter((task) => !task.done),
    [filteredTasks],
  );

  const doneTasks = useMemo(
    () =>
      filteredTasks
        .filter((task) => task.done)
        .sort((a, b) => (b.done_at ?? b.due_date).localeCompare(a.done_at ?? a.due_date)),
    [filteredTasks],
  );

  const groupedTodo = useMemo(() => {
    const map: Record<TaskGroupKey, Task[]> = {
      overdue: [],
      today: [],
      tomorrow: [],
      thisWeek: [],
      later: [],
    };
    for (const task of todoTasks) {
      const group = classifyTaskDueDate(task.due_date, todayIso);
      map[group].push(task);
    }
    return map;
  }, [todoTasks, todayIso]);

  const totalPendingCount = tasks.filter((task) => !task.done).length;

  return (
    <div className="space-y-5">
      <div className="pt-1">
        <h1 className="text-[26px] font-bold tracking-tight text-app-ink leading-tight">
          {t.devoirs.title}
        </h1>
      </div>

      {searchOpen && (
        <div className="relative flex items-center">
          <SearchIcon className="w-4 h-4 text-app-muted absolute left-3.5 pointer-events-none" />
          <input
            type="search"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.devoirs.searchPlaceholder}
            aria-label={t.nav.search}
            className="w-full min-h-[44px] pl-10 pr-11 rounded-2xl bg-white border border-app-border text-sm text-app-ink placeholder:text-app-muted/70 focus:outline-none focus:ring-2 focus:ring-app-ink"
          />
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              onCloseSearch();
            }}
            aria-label={t.common.close}
            className="w-10 h-10 absolute right-0.5 rounded-full flex items-center justify-center text-app-muted hover:text-app-ink"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      <div
        className="grid grid-cols-2 gap-1 p-1 rounded-full bg-app-pill"
        role="tablist"
        aria-label={t.devoirs.title}
      >
        <button
          type="button"
          role="tab"
          aria-selected={segment === 'todo'}
          onClick={() => setSegment('todo')}
          className={`min-h-[44px] rounded-full text-sm font-semibold transition ${
            segment === 'todo' ? 'bg-app-ink text-white' : 'text-app-muted'
          }`}
        >
          {t.devoirs.todoTab(totalPendingCount)}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={segment === 'done'}
          onClick={() => setSegment('done')}
          className={`min-h-[44px] rounded-full text-sm font-semibold transition ${
            segment === 'done' ? 'bg-app-ink text-white' : 'text-app-muted'
          }`}
        >
          {t.devoirs.doneTab}
        </button>
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} />
      ) : segment === 'todo' ? (
        todoTasks.length === 0 ? (
          normalizedQuery ? (
            <EmptyCard
              title={t.devoirs.searchEmptyTitle}
              description={t.devoirs.searchEmptyDescription}
            />
          ) : (
            <EmptyCard
              title={t.devoirs.emptyTitle}
              description={t.devoirs.emptyDescription}
              actionLabel={t.devoirs.emptyAction}
              onAction={onOpenQuickAdd}
            />
          )
        ) : (
          <div className="space-y-5">
            {GROUP_ORDER.map((groupKey) => {
              const items = groupedTodo[groupKey];
              if (items.length === 0) return null;

              const isOverdueGroup = groupKey === 'overdue';

              return (
                <section key={groupKey} className="space-y-2.5">
                  <h2
                    className={`text-xs font-bold uppercase tracking-wider px-1 ${
                      isOverdueGroup ? 'text-red-600' : 'text-app-muted'
                    }`}
                  >
                    {t.devoirs.groups[groupKey]}
                  </h2>
                  <ul className="space-y-2.5">
                    {items.map((task) => (
                      <li key={task.id}>
                        <TaskCard
                          task={task}
                          isOverdue={isOverdueGroup}
                          showChevron
                          onToggle={onToggleTask}
                          onEdit={onEditTask}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )
      ) : doneTasks.length === 0 ? (
        normalizedQuery ? (
          <EmptyCard
            title={t.devoirs.searchEmptyTitle}
            description={t.devoirs.searchEmptyDescription}
          />
        ) : (
          <EmptyCard
            title={t.devoirs.doneEmptyTitle}
            description={t.devoirs.doneEmptyDescription}
          />
        )
      ) : (
        <ul className="space-y-2.5">
          {doneTasks.map((task) => (
            <li key={task.id}>
              <TaskCard
                task={task}
                showChevron
                onToggle={onToggleTask}
                onEdit={onEditTask}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function EmptyCard({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-[20px] bg-white border border-app-border p-6 text-center">
      <p className="text-[15px] font-bold tracking-tight text-app-ink">{title}</p>
      <p className="mt-1.5 text-sm text-app-muted">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 min-h-[44px] px-5 rounded-full bg-app-ink text-white text-sm font-semibold active:scale-95 transition"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
