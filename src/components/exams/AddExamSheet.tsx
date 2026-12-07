import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { t } from '../../i18n';
import { addDaysIso, normalizeDateStr, todayStr } from '../../lib/dates';
import { getStoredLastSubjectId, setStoredLastSubjectId } from '../../hooks/useSubjects';
import type { CreateExamInput, UpdateExamInput } from '../../hooks/useExams';
import type { Exam, Profile, Subject } from '../../types/database';
import { BottomSheet } from '../common/BottomSheet';
import { OTHER_SUBJECT_OPTION, SubjectPillPicker } from '../common/SubjectPillPicker';
import { TrashIcon, XIcon } from '../icons/Icons';

interface AddExamSheetProps {
  open: boolean;
  examToEdit: Exam | null;
  onClose: () => void;
  subjects: Subject[];
  profile: Profile | null;
  onCreateCustomSubject: (name: string) => Promise<{ data: Subject | null; error: string | null }>;
  onAddExam: (input: CreateExamInput) => Promise<{ error: string | null }>;
  onUpdateExam: (examId: string, input: UpdateExamInput) => Promise<{ error: string | null }>;
  onDeleteExam: (examId: string) => Promise<{ error: string | null }>;
}

export function AddExamSheet({
  open,
  examToEdit,
  onClose,
  subjects,
  profile,
  onCreateCustomSubject,
  onAddExam,
  onUpdateExam,
  onDeleteExam,
}: AddExamSheetProps) {
  const timezone = profile?.timezone || 'Africa/Casablanca';
  const dateInputId = useId();
  const chaptersInputId = useId();

  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [customSubjectName, setCustomSubjectName] = useState('');
  const [examDate, setExamDate] = useState('');
  const [chapters, setChapters] = useState('');
  const [defaultItems, setDefaultItems] = useState<string[]>([]);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const wasOpenRef = useRef(false);

  const isEditing = Boolean(examToEdit);

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;

    if (examToEdit) {
      setSelectedSubjectId(examToEdit.subject_id);
      setExamDate(normalizeDateStr(examToEdit.exam_date));
      setChapters(examToEdit.chapters ?? '');
      setDefaultItems([]);
    } else {
      const lastId = getStoredLastSubjectId();
      const validLast = lastId && subjects.some((s) => s.id === lastId);
      setSelectedSubjectId(validLast ? lastId : subjects[0]?.id ?? OTHER_SUBJECT_OPTION);
      setExamDate(addDaysIso(todayStr(timezone), 7));
      setChapters('');
      setDefaultItems([...t.examens.form.defaultRevisionItems]);
    }

    setCustomSubjectName('');
    setConfirmingDelete(false);
    setErrorMsg(null);
    setSubmitting(false);
  }, [open, examToEdit, subjects, timezone]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!examDate) {
      setErrorMsg(t.examens.form.errors.dateRequired);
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
        setErrorMsg(t.examens.form.errors.subjectRequired);
        setSubmitting(false);
        return;
      }

      setStoredLastSubjectId(chosenSubject.id);
      const cleanDate = normalizeDateStr(examDate);

      onClose();
      if (examToEdit) {
        const { error } = await onUpdateExam(examToEdit.id, {
          subject: chosenSubject,
          examDate: cleanDate,
          chapters,
        });
        if (error) console.error(error);
      } else {
        const { error } = await onAddExam({
          subject: chosenSubject,
          examDate: cleanDate,
          chapters,
          initialRevisionItems: defaultItems,
        });
        if (error) console.error(error);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!examToEdit) return;
    onClose();
    const { error } = await onDeleteExam(examToEdit.id);
    if (error) console.error(error);
  };

  return (
    <BottomSheet
      open={open}
      title={isEditing ? t.examens.form.editTitle : t.examens.form.addTitle}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <SubjectPillPicker
          subjects={subjects}
          selectedSubjectId={selectedSubjectId}
          onSelectSubjectId={setSelectedSubjectId}
          customSubjectName={customSubjectName}
          onChangeCustomSubjectName={setCustomSubjectName}
        />

        <div>
          <label
            htmlFor={dateInputId}
            className="block text-xs font-semibold text-app-muted mb-1.5"
          >
            {t.examens.form.dateLabel}
          </label>
          <input
            id={dateInputId}
            type="date"
            min={todayStr(timezone)}
            value={examDate}
            onChange={(e) => setExamDate(normalizeDateStr(e.target.value))}
            className="w-full min-h-[46px] px-4 rounded-2xl bg-app-pill text-sm text-app-ink focus:outline-none focus:ring-2 focus:ring-app-ink"
          />
        </div>

        <div>
          <label
            htmlFor={chaptersInputId}
            className="block text-xs font-semibold text-app-muted mb-1.5"
          >
            {t.examens.form.chaptersLabel}
          </label>
          <input
            id={chaptersInputId}
            type="text"
            value={chapters}
            onChange={(e) => setChapters(e.target.value)}
            placeholder={t.examens.form.chaptersPlaceholder}
            className="w-full min-h-[46px] px-4 rounded-2xl bg-app-pill text-sm text-app-ink placeholder:text-app-muted/70 focus:outline-none focus:ring-2 focus:ring-app-ink"
          />
        </div>

        {!isEditing && defaultItems.length > 0 && (
          <div className="rounded-[18px] bg-app-bg border border-app-border p-3.5 space-y-2">
            <div>
              <p className="text-xs font-semibold text-app-ink">
                {t.examens.form.defaultChecklistLabel}
              </p>
              <p className="text-[11px] text-app-muted">
                {t.examens.form.defaultChecklistHint}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {defaultItems.map((item, idx) => (
                <span
                  key={`${item}-${idx}`}
                  className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-full bg-white border border-app-border text-xs font-medium text-app-ink"
                >
                  <span>{item}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDefaultItems((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label={t.examens.form.removeItemAria(item)}
                    className="w-6 h-6 rounded-full flex items-center justify-center text-app-muted hover:text-app-ink hover:bg-app-pill transition"
                  >
                    <XIcon className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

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
          {submitting
            ? t.common.saving
            : isEditing
              ? t.common.save
              : t.examens.form.addSubmit}
        </button>

        {isEditing && (
          !confirmingDelete ? (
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
                {t.examens.form.deletePrompt}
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
          )
        )}
      </form>
    </BottomSheet>
  );
}
