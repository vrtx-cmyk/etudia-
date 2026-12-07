import { t } from '../../i18n';
import type { Task } from '../../types/database';
import { CheckIcon, ChevronRightIcon } from '../icons/Icons';

interface TaskCardProps {
  task: Task;
  isOverdue?: boolean;
  dayLabel?: string;
  showChevron?: boolean;
  onToggle: (taskId: string) => void;
  onEdit?: (task: Task) => void;
}

export function TaskCard({
  task,
  isOverdue = false,
  dayLabel,
  showChevron = false,
  onToggle,
  onEdit,
}: TaskCardProps) {
  const subjectColor = task.subject?.color ?? '#6B6B6B';
  const subjectName = task.subject?.name ?? '';

  return (
    <div className="rounded-[18px] bg-white border border-app-border px-2.5 py-2 flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => onToggle(task.id)}
        aria-label={
          task.done
            ? t.devoirs.markTodoAria(task.title)
            : t.devoirs.markDoneAria(task.title)
        }
        aria-pressed={task.done}
        className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center hover:bg-app-pill/70 active:scale-95 transition"
      >
        <span
          aria-hidden="true"
          className={`w-5 h-5 rounded-full border flex items-center justify-center transition ${
            task.done
              ? 'bg-app-ink border-app-ink text-white'
              : 'border-[#D1D1D6] bg-white'
          }`}
        >
          {task.done && <CheckIcon className="w-3 h-3" />}
        </span>
      </button>

      {onEdit ? (
        <button
          type="button"
          onClick={() => onEdit(task)}
          aria-label={t.devoirs.editTaskAria(task.title)}
          className="min-w-0 flex-1 min-h-[44px] py-1.5 pr-2 flex items-center justify-between gap-2 text-left rounded-xl hover:bg-app-pill/40 transition"
        >
          <TaskBody
            title={task.title}
            done={task.done}
            subjectColor={subjectColor}
            subjectName={subjectName}
            isOverdue={isOverdue}
            dayLabel={dayLabel}
          />
          {showChevron && (
            <ChevronRightIcon className="w-4 h-4 text-app-muted shrink-0" />
          )}
        </button>
      ) : (
        <div className="min-w-0 flex-1 py-1.5 pr-2">
          <TaskBody
            title={task.title}
            done={task.done}
            subjectColor={subjectColor}
            subjectName={subjectName}
            isOverdue={isOverdue}
            dayLabel={dayLabel}
          />
        </div>
      )}
    </div>
  );
}

function TaskBody({
  title,
  done,
  subjectColor,
  subjectName,
  isOverdue,
  dayLabel,
}: {
  title: string;
  done: boolean;
  subjectColor: string;
  subjectName: string;
  isOverdue: boolean;
  dayLabel?: string;
}) {
  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-center gap-2 mb-0.5">
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: subjectColor }}
        />
        <span className="text-xs font-medium text-app-muted truncate">{subjectName}</span>
        {dayLabel && (
          <span className="text-[11px] font-medium text-app-muted/90 bg-app-pill px-2 py-0.5 rounded-full shrink-0">
            {dayLabel}
          </span>
        )}
        {isOverdue && (
          <span className="text-[11px] font-semibold text-red-600 shrink-0">
            {t.lyoum.overdueBadge}
          </span>
        )}
      </div>
      <p
        className={`text-[15px] font-medium leading-snug break-words ${
          done ? 'line-through text-app-muted' : 'text-app-ink'
        }`}
      >
        {title}
      </p>
    </div>
  );
}
