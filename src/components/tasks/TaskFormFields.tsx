import { useId } from 'react';
import { t } from '../../i18n';
import {
  addDaysIso,
  formatShortFrenchDate,
  getNextMondayIso,
  getThisWeekIso,
  normalizeDateStr,
  todayStr,
  tomorrowStr,
} from '../../lib/dates';
import type { Subject } from '../../types/database';
import { BellIcon } from '../icons/Icons';
import { SubjectPillPicker } from '../common/SubjectPillPicker';

export { OTHER_SUBJECT_OPTION } from '../common/SubjectPillPicker';

interface TaskFormFieldsProps {
  subjects: Subject[];
  selectedSubjectId: string;
  onSelectSubjectId: (id: string) => void;
  customSubjectName: string;
  onChangeCustomSubjectName: (value: string) => void;
  title: string;
  onChangeTitle: (value: string) => void;
  dueDate: string;
  onChangeDueDate: (value: string) => void;
  remindEnabled: boolean;
  onToggleRemind: (enabled: boolean) => void;
  reminderTime: string;
  onChangeReminderTime: (value: string) => void;
  timezone: string;
  autoFocusTitle?: boolean;
}

export function TaskFormFields({
  subjects,
  selectedSubjectId,
  onSelectSubjectId,
  customSubjectName,
  onChangeCustomSubjectName,
  title,
  onChangeTitle,
  dueDate,
  onChangeDueDate,
  remindEnabled,
  onToggleRemind,
  reminderTime,
  onChangeReminderTime,
  timezone,
  autoFocusTitle = false,
}: TaskFormFieldsProps) {
  const titleId = useId();
  const dateInputId = useId();
  const reminderTimeId = useId();

  const todayIso = todayStr(timezone);
  const tomorrowIso = tomorrowStr(timezone);
  const mondayIso = getNextMondayIso(todayIso);
  const thisWeekIso = getThisWeekIso(todayIso);

  const datePresets = [
    { key: 'today', label: t.taskForm.datePills.today, value: todayIso },
    { key: 'tomorrow', label: t.taskForm.datePills.tomorrow, value: tomorrowIso },
    { key: 'monday', label: t.taskForm.datePills.monday, value: mondayIso },
    { key: 'thisWeek', label: t.taskForm.datePills.thisWeek, value: thisWeekIso },
  ];

  const normalizedDueDate = dueDate ? normalizeDateStr(dueDate) : '';
  const isCustomDate =
    normalizedDueDate !== '' && !datePresets.some((p) => p.value === normalizedDueDate);
  const eveningBeforeIso = normalizedDueDate ? addDaysIso(normalizedDueDate, -1) : '';
  const eveningBeforeLabel = eveningBeforeIso ? formatShortFrenchDate(eveningBeforeIso) : '';

  return (
    <div className="space-y-4">
      <SubjectPillPicker
        subjects={subjects}
        selectedSubjectId={selectedSubjectId}
        onSelectSubjectId={onSelectSubjectId}
        customSubjectName={customSubjectName}
        onChangeCustomSubjectName={onChangeCustomSubjectName}
      />

      <div>
        <label htmlFor={titleId} className="block text-xs font-semibold text-app-muted mb-1.5">
          {t.taskForm.descriptionLabel}
        </label>
        <input
          id={titleId}
          type="text"
          autoFocus={autoFocusTitle}
          value={title}
          onChange={(e) => onChangeTitle(e.target.value)}
          placeholder={t.taskForm.descriptionPlaceholder}
          className="w-full min-h-[46px] px-4 rounded-2xl bg-app-pill text-sm text-app-ink placeholder:text-app-muted/70 focus:outline-none focus:ring-2 focus:ring-app-ink"
        />
      </div>

      <div>
        <p className="text-xs font-semibold text-app-muted mb-2">{t.taskForm.dueDateLabel}</p>
        <div className="grid grid-cols-2 gap-2 mb-2">
          {datePresets.map((preset) => {
            const active = normalizedDueDate === preset.value;
            return (
              <button
                key={preset.key}
                type="button"
                onClick={() => onChangeDueDate(preset.value)}
                className={`min-h-[44px] px-2 rounded-2xl text-xs font-semibold transition ${
                  active ? 'bg-app-ink text-white' : 'bg-app-pill text-app-ink'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor={dateInputId}
            className={`text-xs font-semibold shrink-0 ${
              isCustomDate ? 'text-app-ink' : 'text-app-muted'
            }`}
          >
            {t.taskForm.customDateLabel}
          </label>
          <input
            id={dateInputId}
            type="date"
            value={normalizedDueDate}
            onChange={(e) => onChangeDueDate(normalizeDateStr(e.target.value))}
            className="flex-1 min-h-[44px] px-3.5 rounded-2xl bg-app-pill text-sm text-app-ink focus:outline-none focus:ring-2 focus:ring-app-ink"
          />
        </div>
      </div>

      <div className="rounded-[18px] bg-app-bg border border-app-border p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BellIcon className="w-4 h-4 text-app-amber shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-app-ink">
                {t.taskForm.reminderToggleLabel}
              </p>
              {remindEnabled && eveningBeforeLabel && (
                <p className="text-xs text-app-muted">
                  {t.taskForm.reminderHint(eveningBeforeLabel, reminderTime)}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={remindEnabled}
            aria-label={t.taskForm.reminderToggleLabel}
            onClick={() => onToggleRemind(!remindEnabled)}
            className={`w-12 h-7 rounded-full p-0.5 transition flex items-center shrink-0 ${
              remindEnabled ? 'bg-app-ink justify-end' : 'bg-[#D1D1D6] justify-start'
            }`}
          >
            <span className="w-6 h-6 rounded-full bg-white shadow-sm" />
          </button>
        </div>

        {remindEnabled && (
          <div className="flex items-center justify-between gap-3 pt-1 border-t border-app-border">
            <label
              htmlFor={reminderTimeId}
              className="text-xs font-medium text-app-muted"
            >
              {t.taskForm.reminderTimeLabel}
            </label>
            <input
              id={reminderTimeId}
              type="time"
              value={reminderTime}
              onChange={(e) => onChangeReminderTime(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl bg-white border border-app-border text-sm font-medium text-app-ink focus:outline-none focus:ring-2 focus:ring-app-ink"
            />
          </div>
        )}
      </div>
    </div>
  );
}
