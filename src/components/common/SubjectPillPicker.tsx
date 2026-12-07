import { useId } from 'react';
import { t } from '../../i18n';
import type { Subject } from '../../types/database';

export const OTHER_SUBJECT_OPTION = '__other__';

interface SubjectPillPickerProps {
  subjects: Subject[];
  selectedSubjectId: string;
  onSelectSubjectId: (id: string) => void;
  customSubjectName: string;
  onChangeCustomSubjectName: (value: string) => void;
}

export function SubjectPillPicker({
  subjects,
  selectedSubjectId,
  onSelectSubjectId,
  customSubjectName,
  onChangeCustomSubjectName,
}: SubjectPillPickerProps) {
  const customSubjectId = useId();

  return (
    <div>
      <p className="text-xs font-semibold text-app-muted mb-2">
        {t.taskForm.subjectLabel}
      </p>
      <div className="grid grid-cols-3 gap-2">
        {subjects.map((subject) => {
          const active = selectedSubjectId === subject.id;
          return (
            <button
              key={subject.id}
              type="button"
              onClick={() => onSelectSubjectId(subject.id)}
              className={`min-h-[44px] px-2.5 rounded-2xl text-xs font-semibold flex items-center justify-center gap-1.5 transition border ${
                active
                  ? 'bg-app-ink text-white border-app-ink'
                  : 'bg-app-pill text-app-ink border-transparent hover:border-app-border'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: subject.color }}
              />
              <span className="truncate">{subject.name}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onSelectSubjectId(OTHER_SUBJECT_OPTION)}
          className={`min-h-[44px] px-2.5 rounded-2xl text-xs font-semibold flex items-center justify-center gap-1.5 transition border ${
            selectedSubjectId === OTHER_SUBJECT_OPTION
              ? 'bg-app-ink text-white border-app-ink'
              : 'bg-app-pill text-app-ink border-transparent hover:border-app-border'
          }`}
        >
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: '#6B6B6B' }}
          />
          <span className="truncate">+ {t.taskForm.otherSubjectPill}</span>
        </button>
      </div>

      {selectedSubjectId === OTHER_SUBJECT_OPTION && (
        <div className="mt-2.5">
          <label
            htmlFor={customSubjectId}
            className="block text-xs font-semibold text-app-muted mb-1"
          >
            {t.taskForm.customSubjectLabel}
          </label>
          <input
            id={customSubjectId}
            type="text"
            value={customSubjectName}
            onChange={(e) => onChangeCustomSubjectName(e.target.value)}
            placeholder={t.taskForm.customSubjectPlaceholder}
            className="w-full min-h-[44px] px-3.5 rounded-2xl bg-app-pill text-sm text-app-ink placeholder:text-app-muted/70 focus:outline-none focus:ring-2 focus:ring-app-ink"
          />
        </div>
      )}
    </div>
  );
}
