import { useEffect, useRef, useState, type FormEvent } from 'react';
import { t } from '../../i18n';
import { normalizeDateStr, tomorrowStr } from '../../lib/dates';
import { computeEveningBeforeRemindAt } from '../../lib/reminders';
import { getStoredLastSubjectId, setStoredLastSubjectId } from '../../hooks/useSubjects';
import type { CreateTaskInput } from '../../hooks/useTasks';
import type { Profile, Subject } from '../../types/database';
import { BottomSheet } from '../common/BottomSheet';
import { OTHER_SUBJECT_OPTION, TaskFormFields } from './TaskFormFields';

interface QuickAddTaskSheetProps {
  open: boolean;
  onClose: () => void;
  subjects: Subject[];
  profile: Profile | null;
  onCreateCustomSubject: (name: string) => Promise<{ data: Subject | null; error: string | null }>;
  onAddTask: (input: CreateTaskInput) => Promise<{ error: string | null }>;
}

export function QuickAddTaskSheet({
  open,
  onClose,
  subjects,
  profile,
  onCreateCustomSubject,
  onAddTask,
}: QuickAddTaskSheetProps) {
  const timezone = profile?.timezone || 'Africa/Casablanca';
  const defaultReminderTime = profile?.default_reminder_time || '18:00';

  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [customSubjectName, setCustomSubjectName] = useState('');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [remindEnabled, setRemindEnabled] = useState(true);
  const [reminderTime, setReminderTime] = useState(defaultReminderTime);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;

    const lastId = getStoredLastSubjectId();
    const validLast = lastId && subjects.some((s) => s.id === lastId);
    setSelectedSubjectId(validLast ? lastId : subjects[0]?.id ?? OTHER_SUBJECT_OPTION);
    setCustomSubjectName('');
    setTitle('');
    setDueDate(tomorrowStr(timezone));
    setRemindEnabled(true);
    setReminderTime(defaultReminderTime);
    setErrorMsg(null);
    setSubmitting(false);
  }, [open, subjects, timezone, defaultReminderTime]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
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
      const remindAt = remindEnabled
        ? computeEveningBeforeRemindAt(normalizedDueDate, reminderTime, timezone)
        : null;

      // Close immediately for instant <5s optimistic UX, fire DB insert in background.
      onClose();
      const { error } = await onAddTask({
        subject: chosenSubject,
        title,
        dueDate: normalizedDueDate,
        remindAt,
      });
      if (error) {
        // Optimistic rollback already ran in useTasks.
        console.error(error);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet open={open} title={t.taskForm.quickAddTitle} onClose={onClose}>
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
          autoFocusTitle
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
          {t.taskForm.addSubmit}
        </button>
      </form>
    </BottomSheet>
  );
}
