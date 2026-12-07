import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Subject } from '../types/database';

const LAST_SUBJECT_KEY = 'lyoum_last_subject_id';
const DEFAULT_OTHER_COLOR = '#6B6B6B';

export function getStoredLastSubjectId(): string | null {
  try {
    return localStorage.getItem(LAST_SUBJECT_KEY);
  } catch {
    return null;
  }
}

export function setStoredLastSubjectId(subjectId: string) {
  try {
    localStorage.setItem(LAST_SUBJECT_KEY, subjectId);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function useSubjects(userId: string | undefined) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(userId));
  const [error, setError] = useState<string | null>(null);

  const fetchSubjects = useCallback(async () => {
    if (!supabase || !userId) {
      setSubjects([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const { data, error: queryError } = await supabase
      .from('subjects')
      .select('*')
      .eq('user_id', userId)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: true });

    if (queryError) {
      setError(queryError.message);
      setLoading(false);
      return;
    }

    setSubjects((data ?? []) as Subject[]);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void fetchSubjects();
  }, [fetchSubjects]);

  const createCustomSubject = useCallback(
    async (rawName: string): Promise<{ data: Subject | null; error: string | null }> => {
      if (!supabase || !userId) {
        return { data: null, error: 'Non connecté' };
      }

      const cleanName = rawName.trim() || 'Autre';
      const existing = subjects.find(
        (s) => s.name.toLowerCase() === cleanName.toLowerCase(),
      );
      if (existing) {
        setStoredLastSubjectId(existing.id);
        return { data: existing, error: null };
      }

      const { data, error: insertError } = await supabase
        .from('subjects')
        .insert({
          user_id: userId,
          name: cleanName,
          color: DEFAULT_OTHER_COLOR,
          is_default: false,
        })
        .select('*')
        .single();

      if (insertError || !data) {
        return { data: null, error: insertError?.message ?? 'Erreur lors de la création' };
      }

      const created = data as Subject;
      setSubjects((prev) => [...prev, created]);
      setStoredLastSubjectId(created.id);
      return { data: created, error: null };
    },
    [userId, subjects],
  );

  const deleteSubject = useCallback(
    async (subjectId: string): Promise<{ error: string | null }> => {
      if (!supabase || !userId) return { error: 'Non connecté' };

      const target = subjects.find((s) => s.id === subjectId);
      if (!target || target.is_default) return { error: null };

      setSubjects((prev) => prev.filter((s) => s.id !== subjectId));

      const { error: deleteError } = await supabase
        .from('subjects')
        .delete()
        .eq('id', subjectId)
        .eq('user_id', userId)
        .eq('is_default', false);

      if (deleteError) {
        setSubjects((prev) => [...prev, target]);
        return { error: deleteError.message };
      }

      return { error: null };
    },
    [subjects, userId],
  );

  return {
    subjects,
    loading,
    error,
    refetch: fetchSubjects,
    createCustomSubject,
    deleteSubject,
  };
}
