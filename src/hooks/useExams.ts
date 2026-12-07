import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { normalizeDateStr, todayStr } from '../lib/dates';
import type { Exam, RevisionItem, Subject } from '../types/database';

const READY_SHOWN_KEY = 'lyoum_ready_shown_exams';

export function hasShownReadyForExam(examId: string): boolean {
  try {
    const raw = localStorage.getItem(READY_SHOWN_KEY);
    if (!raw) return false;
    const ids = JSON.parse(raw) as unknown;
    return Array.isArray(ids) && ids.includes(examId);
  } catch {
    return false;
  }
}

export function markReadyShownForExam(examId: string) {
  try {
    const raw = localStorage.getItem(READY_SHOWN_KEY);
    const ids = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(ids) ? (ids as string[]) : [];
    if (!list.includes(examId)) {
      localStorage.setItem(READY_SHOWN_KEY, JSON.stringify([...list, examId]));
    }
  } catch {
    // Ignore storage errors
  }
}

export interface CreateExamInput {
  subject: Subject;
  examDate: string;
  chapters: string;
  initialRevisionItems: string[];
}

export interface UpdateExamInput {
  subject: Subject;
  examDate: string;
  chapters: string;
}

export function useExams(userId: string | undefined, timezone: string) {
  const [exams, setExams] = useState<Exam[]>([]);
  const [revisionItems, setRevisionItems] = useState<RevisionItem[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(userId));
  const [error, setError] = useState<string | null>(null);

  const fetchExams = useCallback(async () => {
    if (!supabase || !userId) {
      setExams([]);
      setRevisionItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const [examsRes, itemsRes] = await Promise.all([
      supabase
        .from('exams')
        .select('*, subject:subjects(*)')
        .eq('user_id', userId)
        .order('exam_date', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase
        .from('revision_items')
        .select('*')
        .eq('user_id', userId)
        .order('position', { ascending: true })
        .order('created_at', { ascending: true }),
    ]);

    if (examsRes.error) {
      setError(examsRes.error.message);
      setLoading(false);
      return;
    }
    if (itemsRes.error) {
      setError(itemsRes.error.message);
      setLoading(false);
      return;
    }

    setExams((examsRes.data ?? []) as Exam[]);
    setRevisionItems((itemsRes.data ?? []) as RevisionItem[]);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void fetchExams();
  }, [fetchExams]);

  const upcomingExams = useMemo(() => {
    const today = todayStr(timezone);
    return exams
      .filter((exam) => normalizeDateStr(exam.exam_date) >= today)
      .sort((a, b) =>
        normalizeDateStr(a.exam_date).localeCompare(normalizeDateStr(b.exam_date)),
      );
  }, [exams, timezone]);

  const nextExam = upcomingExams[0] ?? null;

  const addExam = useCallback(
    async (input: CreateExamInput): Promise<{ error: string | null }> => {
      if (!supabase || !userId) return { error: 'Non connecté' };

      const cleanDate = normalizeDateStr(input.examDate);
      const cleanChapters = input.chapters.trim();
      const tempExamId = `temp-exam-${crypto.randomUUID()}`;
      const nowIso = new Date().toISOString();

      const optimisticExam: Exam = {
        id: tempExamId,
        user_id: userId,
        subject_id: input.subject.id,
        exam_date: cleanDate,
        chapters: cleanChapters,
        created_at: nowIso,
        subject: input.subject,
      };

      const cleanedTitles = input.initialRevisionItems
        .map((title) => title.trim())
        .filter(Boolean);

      const optimisticItems: RevisionItem[] = cleanedTitles.map((title, idx) => ({
        id: `temp-rev-${crypto.randomUUID()}`,
        exam_id: tempExamId,
        user_id: userId,
        title,
        done: false,
        position: idx,
        created_at: nowIso,
      }));

      setExams((prev) => [...prev, optimisticExam]);
      if (optimisticItems.length > 0) {
        setRevisionItems((prev) => [...prev, ...optimisticItems]);
      }

      const { data: createdExam, error: examErr } = await supabase
        .from('exams')
        .insert({
          user_id: userId,
          subject_id: input.subject.id,
          exam_date: cleanDate,
          chapters: cleanChapters,
        })
        .select('*, subject:subjects(*)')
        .single();

      if (examErr || !createdExam) {
        setExams((prev) => prev.filter((item) => item.id !== tempExamId));
        setRevisionItems((prev) => prev.filter((item) => item.exam_id !== tempExamId));
        return { error: examErr?.message ?? 'Impossible d’ajouter l’examen' };
      }

      const savedExam = createdExam as Exam;
      setExams((prev) => prev.map((item) => (item.id === tempExamId ? savedExam : item)));

      if (cleanedTitles.length > 0) {
        const { data: createdItems, error: itemsErr } = await supabase
          .from('revision_items')
          .insert(
            cleanedTitles.map((title, idx) => ({
              exam_id: savedExam.id,
              user_id: userId,
              title,
              done: false,
              position: idx,
            })),
          )
          .select('*');

        if (itemsErr || !createdItems) {
          setRevisionItems((prev) => prev.filter((item) => item.exam_id !== tempExamId));
          return { error: itemsErr?.message ?? null };
        }

        const savedItems = createdItems as RevisionItem[];
        setRevisionItems((prev) => [
          ...prev.filter((item) => item.exam_id !== tempExamId),
          ...savedItems,
        ]);
      }

      return { error: null };
    },
    [userId],
  );

  const updateExam = useCallback(
    async (examId: string, input: UpdateExamInput): Promise<{ error: string | null }> => {
      if (!supabase || !userId) return { error: 'Non connecté' };

      const current = exams.find((e) => e.id === examId);
      if (!current) return { error: 'Examen introuvable' };

      const cleanDate = normalizeDateStr(input.examDate);
      const cleanChapters = input.chapters.trim();

      const optimistic: Exam = {
        ...current,
        subject_id: input.subject.id,
        subject: input.subject,
        exam_date: cleanDate,
        chapters: cleanChapters,
      };

      setExams((prev) => prev.map((e) => (e.id === examId ? optimistic : e)));

      if (examId.startsWith('temp-')) return { error: null };

      const { data, error: updateErr } = await supabase
        .from('exams')
        .update({
          subject_id: input.subject.id,
          exam_date: cleanDate,
          chapters: cleanChapters,
        })
        .eq('id', examId)
        .eq('user_id', userId)
        .select('*, subject:subjects(*)')
        .single();

      if (updateErr || !data) {
        setExams((prev) => prev.map((e) => (e.id === examId ? current : e)));
        return { error: updateErr?.message ?? 'Impossible de modifier l’examen' };
      }

      setExams((prev) => prev.map((e) => (e.id === examId ? (data as Exam) : e)));
      return { error: null };
    },
    [exams, userId],
  );

  const deleteExam = useCallback(
    async (examId: string): Promise<{ error: string | null }> => {
      if (!supabase || !userId) return { error: 'Non connecté' };

      const currentExam = exams.find((e) => e.id === examId);
      if (!currentExam) return { error: null };
      const currentItems = revisionItems.filter((item) => item.exam_id === examId);

      setExams((prev) => prev.filter((e) => e.id !== examId));
      setRevisionItems((prev) => prev.filter((item) => item.exam_id !== examId));

      if (examId.startsWith('temp-')) return { error: null };

      const { error: deleteErr } = await supabase
        .from('exams')
        .delete()
        .eq('id', examId)
        .eq('user_id', userId);

      if (deleteErr) {
        setExams((prev) => [...prev, currentExam]);
        setRevisionItems((prev) => [...prev, ...currentItems]);
        return { error: deleteErr.message };
      }

      return { error: null };
    },
    [exams, revisionItems, userId],
  );

  const addRevisionItem = useCallback(
    async (examId: string, rawTitle: string): Promise<{ error: string | null }> => {
      if (!supabase || !userId) return { error: 'Non connecté' };
      const cleanTitle = rawTitle.trim();
      if (!cleanTitle) return { error: null };

      const existing = revisionItems.filter((item) => item.exam_id === examId);
      const nextPosition =
        existing.reduce((max, item) => Math.max(max, item.position), -1) + 1;

      const tempId = `temp-rev-${crypto.randomUUID()}`;
      const optimistic: RevisionItem = {
        id: tempId,
        exam_id: examId,
        user_id: userId,
        title: cleanTitle,
        done: false,
        position: nextPosition,
        created_at: new Date().toISOString(),
      };

      setRevisionItems((prev) => [...prev, optimistic]);

      if (examId.startsWith('temp-')) return { error: null };

      const { data, error: insertErr } = await supabase
        .from('revision_items')
        .insert({
          exam_id: examId,
          user_id: userId,
          title: cleanTitle,
          done: false,
          position: nextPosition,
        })
        .select('*')
        .single();

      if (insertErr || !data) {
        setRevisionItems((prev) => prev.filter((item) => item.id !== tempId));
        return { error: insertErr?.message ?? 'Impossible d’ajouter l’élément' };
      }

      setRevisionItems((prev) =>
        prev.map((item) => (item.id === tempId ? (data as RevisionItem) : item)),
      );
      return { error: null };
    },
    [revisionItems, userId],
  );

  const toggleRevisionItem = useCallback(
    async (
      itemId: string,
    ): Promise<{ error: string | null; completedExamId: string | null }> => {
      if (!supabase || !userId) return { error: 'Non connecté', completedExamId: null };

      const current = revisionItems.find((item) => item.id === itemId);
      if (!current) return { error: null, completedExamId: null };

      const nextDone = !current.done;
      const updatedList = revisionItems.map((item) =>
        item.id === itemId ? { ...item, done: nextDone } : item,
      );
      setRevisionItems(updatedList);

      const examItems = updatedList.filter((item) => item.exam_id === current.exam_id);
      const allDoneNow =
        nextDone && examItems.length > 0 && examItems.every((item) => item.done);

      if (!itemId.startsWith('temp-')) {
        const { error: updateErr } = await supabase
          .from('revision_items')
          .update({ done: nextDone })
          .eq('id', itemId)
          .eq('user_id', userId);

        if (updateErr) {
          setRevisionItems(revisionItems);
          return { error: updateErr.message, completedExamId: null };
        }
      }

      return {
        error: null,
        completedExamId: allDoneNow ? current.exam_id : null,
      };
    },
    [revisionItems, userId],
  );

  const renameRevisionItem = useCallback(
    async (itemId: string, rawTitle: string): Promise<{ error: string | null }> => {
      if (!supabase || !userId) return { error: 'Non connecté' };
      const cleanTitle = rawTitle.trim();
      if (!cleanTitle) return { error: null };

      const current = revisionItems.find((item) => item.id === itemId);
      if (!current || current.title === cleanTitle) return { error: null };

      setRevisionItems((prev) =>
        prev.map((item) => (item.id === itemId ? { ...item, title: cleanTitle } : item)),
      );

      if (itemId.startsWith('temp-')) return { error: null };

      const { error: updateErr } = await supabase
        .from('revision_items')
        .update({ title: cleanTitle })
        .eq('id', itemId)
        .eq('user_id', userId);

      if (updateErr) {
        setRevisionItems((prev) =>
          prev.map((item) => (item.id === itemId ? current : item)),
        );
        return { error: updateErr.message };
      }

      return { error: null };
    },
    [revisionItems, userId],
  );

  const deleteRevisionItem = useCallback(
    async (itemId: string): Promise<{ error: string | null }> => {
      if (!supabase || !userId) return { error: 'Non connecté' };

      const current = revisionItems.find((item) => item.id === itemId);
      if (!current) return { error: null };

      setRevisionItems((prev) => prev.filter((item) => item.id !== itemId));

      if (itemId.startsWith('temp-')) return { error: null };

      const { error: deleteErr } = await supabase
        .from('revision_items')
        .delete()
        .eq('id', itemId)
        .eq('user_id', userId);

      if (deleteErr) {
        setRevisionItems((prev) => [...prev, current]);
        return { error: deleteErr.message };
      }

      return { error: null };
    },
    [revisionItems, userId],
  );

  return {
    exams: upcomingExams,
    nextExam,
    revisionItems,
    loading,
    error,
    refetch: fetchExams,
    addExam,
    updateExam,
    deleteExam,
    addRevisionItem,
    toggleRevisionItem,
    renameRevisionItem,
    deleteRevisionItem,
  };
}
