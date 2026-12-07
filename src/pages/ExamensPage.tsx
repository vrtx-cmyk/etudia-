import { useMemo, useState, type FormEvent } from 'react';
import { t } from '../i18n';
import {
  diffDaysIso,
  formatExamHeroDate,
  formatShortFrenchDate,
  todayStr,
} from '../lib/dates';
import type { Exam, Profile, RevisionItem } from '../types/database';
import { ErrorState, LoadingState } from '../components/common/StateViews';
import {
  BookOpenIcon,
  CalendarIcon,
  CheckIcon,
  ChevronRightIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
  XIcon,
} from '../components/icons/Icons';

interface ExamensPageProps {
  profile: Profile | null;
  exams: Exam[];
  nextExam: Exam | null;
  revisionItems: RevisionItem[];
  loading: boolean;
  error: string | null;
  searchOpen: boolean;
  onCloseSearch: () => void;
  onRetry: () => void;
  onOpenAddExam: () => void;
  onEditExam: (exam: Exam) => void;
  onAddRevisionItem: (examId: string, title: string) => Promise<{ error: string | null }>;
  onToggleRevisionItem: (
    itemId: string,
  ) => Promise<{ error: string | null; completedExamId: string | null }>;
  onRenameRevisionItem: (itemId: string, title: string) => Promise<{ error: string | null }>;
  onDeleteRevisionItem: (itemId: string) => Promise<{ error: string | null }>;
  onExamRevisionCompleted: (examId: string) => void;
}

export function ExamensPage({
  profile,
  exams,
  nextExam,
  revisionItems,
  loading,
  error,
  searchOpen,
  onCloseSearch,
  onRetry,
  onOpenAddExam,
  onEditExam,
  onAddRevisionItem,
  onToggleRevisionItem,
  onRenameRevisionItem,
  onDeleteRevisionItem,
  onExamRevisionCompleted,
}: ExamensPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [newRevisionTitle, setNewRevisionTitle] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renamingValue, setRenamingValue] = useState('');

  const timezone = profile?.timezone || 'Africa/Casablanca';
  const todayIso = todayStr(timezone);
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredExams = useMemo(() => {
    if (!normalizedQuery) return exams;
    return exams.filter((exam) => {
      const subjectMatch = (exam.subject?.name ?? '').toLowerCase().includes(normalizedQuery);
      const chaptersMatch = (exam.chapters ?? '').toLowerCase().includes(normalizedQuery);
      return subjectMatch || chaptersMatch;
    });
  }, [exams, normalizedQuery]);

  const heroExam = normalizedQuery ? (filteredExams[0] ?? null) : nextExam;
  const upcomingRest = normalizedQuery ? filteredExams.slice(1) : exams.slice(1);

  const heroRevisionItems = useMemo(() => {
    if (!heroExam) return [];
    return revisionItems.filter((item) => item.exam_id === heroExam.id);
  }, [revisionItems, heroExam]);

  const heroRevisionDoneCount = heroRevisionItems.filter((item) => item.done).length;

  const handleAddRevisionSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!heroExam || !newRevisionTitle.trim()) return;
    const title = newRevisionTitle;
    setNewRevisionTitle('');
    await onAddRevisionItem(heroExam.id, title);
  };

  const handleToggleItem = async (itemId: string) => {
    const res = await onToggleRevisionItem(itemId);
    if (res.completedExamId) {
      onExamRevisionCompleted(res.completedExamId);
    }
  };

  const commitRename = async (itemId: string) => {
    const trimmed = renamingValue.trim();
    setRenamingId(null);
    if (trimmed) {
      await onRenameRevisionItem(itemId, trimmed);
    }
  };

  return (
    <div className="space-y-5">
      <div className="pt-1 flex items-center justify-between gap-3">
        <h1 className="text-[26px] font-bold tracking-tight text-app-ink leading-tight">
          {t.examens.title}
        </h1>

        <button
          type="button"
          onClick={onOpenAddExam}
          className="min-h-[44px] px-4 rounded-full bg-app-ink text-white text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition shrink-0"
        >
          <PlusIcon className="w-4 h-4" />
          <span>{t.examens.addButton}</span>
        </button>
      </div>

      {searchOpen && (
        <div className="relative flex items-center">
          <SearchIcon className="w-4 h-4 text-app-muted absolute left-3.5 pointer-events-none" />
          <input
            type="search"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.examens.searchPlaceholder}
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

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} />
      ) : exams.length === 0 ? (
        <div className="rounded-[20px] bg-white border border-app-border p-6 text-center">
          <p className="text-[15px] font-bold tracking-tight text-app-ink">
            {t.examens.emptyTitle}
          </p>
          <p className="mt-1.5 text-sm text-app-muted">{t.examens.emptyDescription}</p>
          <button
            type="button"
            onClick={onOpenAddExam}
            className="mt-4 min-h-[44px] px-5 rounded-full bg-app-ink text-white text-sm font-semibold active:scale-95 transition"
          >
            {t.examens.addButton}
          </button>
        </div>
      ) : !heroExam ? (
        <div className="rounded-[20px] bg-white border border-app-border p-6 text-center">
          <p className="text-[15px] font-bold tracking-tight text-app-ink">
            {t.examens.searchEmptyTitle}
          </p>
          <p className="mt-1.5 text-sm text-app-muted">
            {t.examens.searchEmptyDescription}
          </p>
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={() => onEditExam(heroExam)}
            aria-label={t.examens.editExamAria(heroExam.subject?.name ?? '')}
            className="w-full text-left rounded-[22px] bg-app-ink text-white p-5 space-y-3 active:scale-[0.99] transition"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: heroExam.subject?.color ?? '#6B6B6B' }}
                />
                <span className="text-xs font-semibold text-white/80 uppercase tracking-wide">
                  {t.examens.nextExamLabel}
                </span>
              </div>
              <ChevronRightIcon className="w-4 h-4 text-white/60 shrink-0" />
            </div>

            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[22px] font-bold tracking-tight leading-tight truncate">
                  {heroExam.subject?.name ?? ''}
                </p>
                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-white/75">
                  <CalendarIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{formatExamHeroDate(heroExam.exam_date)}</span>
                </div>
              </div>

              <span className="shrink-0 px-3.5 py-1.5 rounded-full bg-white/15 text-sm font-bold tracking-tight text-white">
                {t.examens.daysCount(Math.max(0, diffDaysIso(heroExam.exam_date, todayIso)))}
              </span>
            </div>

            {heroExam.chapters && (
              <p className="text-xs text-white/75 line-clamp-2 pt-1 border-t border-white/10">
                {heroExam.chapters}
              </p>
            )}
          </button>

          <section aria-labelledby="revision-heading" className="space-y-3">
            <div className="flex items-center justify-between px-0.5">
              <h2
                id="revision-heading"
                className="text-[17px] font-bold tracking-tight text-app-ink"
              >
                {t.examens.revisionTitle}
              </h2>
              {heroRevisionItems.length > 0 && (
                <span className="text-xs font-semibold text-app-muted">
                  {t.examens.revisionProgress(heroRevisionDoneCount, heroRevisionItems.length)}
                </span>
              )}
            </div>

            <div className="rounded-[20px] bg-white border border-app-border p-3 space-y-1.5">
              {heroRevisionItems.length === 0 ? (
                <p className="text-sm text-app-muted text-center py-3">
                  {t.examens.revisionEmpty}
                </p>
              ) : (
                <ul className="divide-y divide-app-border">
                  {heroRevisionItems.map((item) => {
                    const isRenaming = renamingId === item.id;

                    return (
                      <li key={item.id} className="flex items-center gap-1 py-1">
                        <button
                          type="button"
                          onClick={() => void handleToggleItem(item.id)}
                          aria-label={
                            item.done
                              ? t.examens.revisionMarkTodoAria(item.title)
                              : t.examens.revisionMarkDoneAria(item.title)
                          }
                          aria-pressed={item.done}
                          className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center hover:bg-app-pill/70 active:scale-95 transition"
                        >
                          <span
                            aria-hidden="true"
                            className={`w-5 h-5 rounded-full border flex items-center justify-center transition ${
                              item.done
                                ? 'bg-app-ink border-app-ink text-white'
                                : 'border-[#D1D1D6] bg-white'
                            }`}
                          >
                            {item.done && <CheckIcon className="w-3 h-3" />}
                          </span>
                        </button>

                        {isRenaming ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              void commitRename(item.id);
                            }}
                            className="flex-1 min-w-0 flex items-center gap-1.5"
                          >
                            <input
                              type="text"
                              autoFocus
                              value={renamingValue}
                              onChange={(e) => setRenamingValue(e.target.value)}
                              onBlur={() => void commitRename(item.id)}
                              className="w-full min-h-[40px] px-3 rounded-xl bg-app-pill text-sm text-app-ink focus:outline-none focus:ring-2 focus:ring-app-ink"
                            />
                          </form>
                        ) : (
                          <span
                            className={`flex-1 min-w-0 text-sm font-medium break-words ${
                              item.done ? 'line-through text-app-muted' : 'text-app-ink'
                            }`}
                          >
                            {item.title}
                          </span>
                        )}

                        {!isRenaming && (
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingId(item.id);
                              setRenamingValue(item.title);
                            }}
                            aria-label={t.examens.revisionRenameAria(item.title)}
                            className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-app-muted hover:text-app-ink hover:bg-app-pill/60 transition"
                          >
                            <PencilIcon className="w-4 h-4" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => void onDeleteRevisionItem(item.id)}
                          aria-label={t.examens.revisionDeleteAria(item.title)}
                          className="w-11 h-11 -mr-1 shrink-0 rounded-full flex items-center justify-center text-app-muted hover:text-red-600 hover:bg-red-50 transition"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              <form onSubmit={handleAddRevisionSubmit} className="flex items-center gap-2 pt-2">
                <input
                  type="text"
                  value={newRevisionTitle}
                  onChange={(e) => setNewRevisionTitle(e.target.value)}
                  placeholder={t.examens.revisionInputPlaceholder}
                  aria-label={t.examens.revisionInputPlaceholder}
                  className="flex-1 min-h-[44px] px-3.5 rounded-2xl bg-app-pill text-sm text-app-ink placeholder:text-app-muted/70 focus:outline-none focus:ring-2 focus:ring-app-ink"
                />
                <button
                  type="submit"
                  disabled={!newRevisionTitle.trim()}
                  className="min-h-[44px] px-4 rounded-2xl bg-app-ink text-white text-xs font-semibold disabled:opacity-40 active:scale-95 transition shrink-0"
                >
                  {t.examens.revisionAddButton}
                </button>
              </form>
            </div>
          </section>

          <section aria-labelledby="upcoming-exams-heading" className="space-y-3">
            <h2
              id="upcoming-exams-heading"
              className="text-[17px] font-bold tracking-tight text-app-ink px-0.5"
            >
              {t.examens.upcomingTitle}
            </h2>

            {upcomingRest.length === 0 ? (
              <div className="rounded-[18px] bg-white border border-app-border p-4 text-center">
                <p className="text-sm text-app-muted">{t.examens.upcomingOnlyOne}</p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {upcomingRest.map((exam) => {
                  const days = Math.max(0, diffDaysIso(exam.exam_date, todayIso));
                  const shortDate = formatShortFrenchDate(exam.exam_date);
                  const subjectColor = exam.subject?.color ?? '#6B6B6B';
                  const subjectName = exam.subject?.name ?? '';

                  return (
                    <li key={exam.id}>
                      <button
                        type="button"
                        onClick={() => onEditExam(exam)}
                        aria-label={t.examens.editExamAria(subjectName)}
                        className="w-full rounded-[18px] bg-white border border-app-border p-3.5 flex items-center gap-3.5 text-left hover:bg-app-pill/30 active:scale-[0.99] transition"
                      >
                        <div
                          className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 text-white"
                          style={{ backgroundColor: subjectColor }}
                        >
                          <BookOpenIcon className="w-5 h-5" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-[15px] font-bold tracking-tight text-app-ink truncate">
                            {subjectName}
                          </p>
                          <p className="text-xs font-medium text-app-muted mt-0.5">
                            {t.examens.inDaysWithDate(days, shortDate)}
                          </p>
                        </div>

                        <ChevronRightIcon className="w-4 h-4 text-app-muted shrink-0" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
