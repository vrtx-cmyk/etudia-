import { useEffect, useState, type FormEvent } from 'react';
import { t } from '../../i18n';
import { normalizeDateStr } from '../../lib/dates';
import {
  computeEveningBeforeRemindAt,
  extractLocalTimeFromIso,
} from '../../lib/reminders';
import { setStoredLastSubjectId } from '../../hooks/useSubjects';
import type { UpdateTaskInput } from '../../hooks/useTasks';
import type { Profile, Subject, Task } from '../../types/database';
import { BottomSheet } from '../common/BottomSheet';
import { TrashIcon } from '../icons/Icons';
import { OTHER_SUBJECT_OPTION, TaskFormFields } from './TaskFormFields';

interface EditTaskSheetProps {
  task: Task | null;
  onClose: () => void;
  subjects: Subject[];
  profile: Profile | null;
  onCreateCustomSubject: (name: string) => Promise<{ data: Subject | null; error: string | null }>;
  onUpdateTask: (taskId: string, input: UpdateTaskInput) => Promise<{ error: string | null }>;
  onDeleteTask: (taskId: string) => Promise<{ error: string | null }>;
}

export function EditTaskSheet({
  task,
  onClose,
  subjects,
  profile,
  onCreateCustomSubject,
  onUpdateTask,
  onDeleteTask,
}: EditTaskSheetProps) {
  const timezone = profile?.timezone || 'Africa/Casablanca';
  const defaultReminderTime = profile?.default_reminder_time || '18:00';

  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [customSubjectName, setCustomSubjectName] = useState('');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [remindEnabled, setRemindEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState(defaultReminderTime);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!task) return;

    setSelectedSubjectId(task.subject_id);
    setCustomSubjectName('');
    setTitle(task.title);
    setDueDate(task.due_date);
    setRemindEnabled(Boolean(task.remind_at));
    setReminderTime(
      extractLocalTimeFromIso(task.remind_at, timezone, defaultReminderTime),
    );
    setConfirmingDelete(false);
    setErrorMsg(null);
    setSubmitting(false);
  }, [task, timezone, defaultReminderTime]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!task) return;
    setErrorMsg(null);

    if (!title.trim()) {
      setErrorMsg(t.taskForm.errors.titleRequired);
      return;
    }
    if (!dueDate) {
      setErrorMsg(t.taskForm.errors.dateRequired);
      return;
    }

    setSubmitting(true);
    try {
      let chosenSubject: Subject | undefined;

      if (selectedSubjectId === OTHER_SUBJECT_OPTION) {
        const { data: created, error: subErr } = await onCreateCustomSubject(
          customSubjectName || t.taskForm.otherSubjectPill,
        );
        if (subErr || !created) {
          setErrorMsg(subErr ?? t.common.genericError);
          setSubmitting(false);
          return;
        }
        chosenSubject = created;
      } else {
        chosenSubject = subjects.find((s) => s.id === selectedSubjectId);
      }

      if (!chosenSubject) {
        setErrorMsg(t.taskForm.errors.subjectRequired);
        setSubmitting(false);
        return;
      }

      setStoredLastSubjectId(chosenSubject.id);

      const normalizedDueDate = normalizeDateStr(dueDate);
      const newRemindAt = remindEnabled
        ? computeEveningBeforeRemindAt(normalizedDueDate, reminderTime, timezone)
        : null;

      const dueDateChanged = normalizedDueDate !== normalizeDateStr(task.due_date);
      const reminderChanged = newRemindAt !== task.remind_at;
      const resetRemindedAt = dueDateChanged || reminderChanged;

      onClose();
      const { error } = await onUpdateTask(task.id, {
        subject: chosenSubject,
        title,
        dueDate: normalizedDueDate,
        remindAt: newRemindAt,
        resetRemindedAt,
      });
      if (error) {
        console.error(error);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!task) return;
    onClose();
    const { error } = await onDeleteTask(task.id);
    if (error) {
      console.error(error);
    }
  };

  return (
    <BottomSheet
      open={Boolean(task)}
      title={t.taskForm.editTitle}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <TaskFormFields
          subjects={subjects}
          selectedSubjectId={selectedSubjectId}
          onSelectSubjectId={setSelectedSubjectId}
          customSubjectName={customSubjectName}
          onChangeCustomSubjectName={setCustomSubjectName}
          title={title}
          onChangeTitle={setTitle}
          dueDate={dueDate}
          onChangeDueDate={setDueDate}
          remindEnabled={remindEnabled}
          onToggleRemind={setRemindEnabled}
          reminderTime={reminderTime}
          onChangeReminderTime={setReminderTime}
          timezone={timezone}
        />

        {errorMsg && (
          <p className="text-xs font-medium text-red-600" role="alert">
            {errorMsg}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full min-h-[48px] rounded-full bg-app-ink text-white text-sm font-semibold active:scale-[0.99] transition disabled:opacity-60"
        >
          {submitting ? t.common.saving : t.common.save}
        </button>

        {!confirmingDelete ? (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            className="w-full min-h-[44px] rounded-full border border-red-200 text-red-600 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-red-50 transition"
          >
            <TrashIcon className="w-4 h-4" />
            <span>{t.common.delete}</span>
          </button>
        ) : (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-3.5 space-y-2.5">
            <p className="text-xs font-semibold text-red-700 text-center">
              {t.taskForm.deletePrompt}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="min-h-[44px] rounded-full bg-white border border-app-border text-xs font-semibold text-app-ink"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="min-h-[44px] rounded-full bg-red-600 text-white text-xs font-semibold"
              >
                {t.common.confirmDelete}
              </button>
            </div>
          </div>
        )}
      </form>
    </BottomSheet>
  );
}
