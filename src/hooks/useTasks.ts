import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Subject, Task } from '../types/database';

export interface CreateTaskInput {
  subject: Subject;
  title: string;
  dueDate: string;
  remindAt: string | null;
}

export interface UpdateTaskInput {
  subject: Subject;
  title: string;
  dueDate: string;
  remindAt: string | null;
  resetRemindedAt: boolean;
}

export function useTasks(userId: string | undefined) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(userId));
  const [error, setError] = useState<string | null>(null);

  const fetchTasks = useCallback(async () => {
    if (!supabase || !userId) {
      setTasks([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const { data, error: queryError } = await supabase
      .from('tasks')
      .select('*, subject:subjects(*)')
      .eq('user_id', userId)
      .order('due_date', { ascending: true })
      .order('created_at', { ascending: true });

    if (queryError) {
      setError(queryError.message);
      setLoading(false);
      return;
    }

    setTasks((data ?? []) as Task[]);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void fetchTasks();
  }, [fetchTasks]);

  const addTask = useCallback(
    async (input: CreateTaskInput): Promise<{ error: string | null }> => {
      if (!supabase || !userId) return { error: 'Non connecté' };

      const tempId = `temp-${crypto.randomUUID()}`;
      const optimisticTask: Task = {
        id: tempId,
        user_id: userId,
        subject_id: input.subject.id,
        title: input.title.trim(),
        due_date: input.dueDate,
        remind_at: input.remindAt,
        reminded_at: null,
        done: false,
        done_at: null,
        created_at: new Date().toISOString(),
        subject: input.subject,
      };

      setTasks((prev) => [...prev, optimisticTask]);

      const { data, error: insertError } = await supabase
        .from('tasks')
        .insert({
          user_id: userId,
          subject_id: input.subject.id,
          title: optimisticTask.title,
          due_date: optimisticTask.due_date,
          remind_at: optimisticTask.remind_at,
          done: false,
        })
        .select('*, subject:subjects(*)')
        .single();

      if (insertError || !data) {
        setTasks((prev) => prev.filter((item) => item.id !== tempId));
        return { error: insertError?.message ?? 'Impossible d’ajouter le devoir' };
      }

      const savedTask = data as Task;
      setTasks((prev) => prev.map((item) => (item.id === tempId ? savedTask : item)));
      return { error: null };
    },
    [userId],
  );

  const toggleTask = useCallback(
    async (taskId: string): Promise<{ error: string | null }> => {
      if (!supabase || !userId) return { error: 'Non connecté' };

      const current = tasks.find((tItem) => tItem.id === taskId);
      if (!current) return { error: null };

      const nextDone = !current.done;
      const nextDoneAt = nextDone ? new Date().toISOString() : null;

      setTasks((prev) =>
        prev.map((item) =>
          item.id === taskId ? { ...item, done: nextDone, done_at: nextDoneAt } : item,
        ),
      );

      if (taskId.startsWith('temp-')) {
        return { error: null };
      }

      const { error: updateError } = await supabase
        .from('tasks')
        .update({ done: nextDone, done_at: nextDoneAt })
        .eq('id', taskId)
        .eq('user_id', userId);

      if (updateError) {
        setTasks((prev) => prev.map((item) => (item.id === taskId ? current : item)));
        return { error: updateError.message };
      }

      return { error: null };
    },
    [tasks, userId],
  );

  const updateTask = useCallback(
    async (taskId: string, input: UpdateTaskInput): Promise<{ error: string | null }> => {
      if (!supabase || !userId) return { error: 'Non connecté' };

      const current = tasks.find((tItem) => tItem.id === taskId);
      if (!current) return { error: 'Devoir introuvable' };

      const cleanTitle = input.title.trim();
      const nextRemindedAt = input.resetRemindedAt ? null : current.reminded_at;

      const optimistic: Task = {
        ...current,
        subject_id: input.subject.id,
        subject: input.subject,
        title: cleanTitle,
        due_date: input.dueDate,
        remind_at: input.remindAt,
        reminded_at: nextRemindedAt,
      };

      setTasks((prev) => prev.map((item) => (item.id === taskId ? optimistic : item)));

      if (taskId.startsWith('temp-')) {
        return { error: null };
      }

      const payload: Record<string, unknown> = {
        subject_id: input.subject.id,
        title: cleanTitle,
        due_date: input.dueDate,
        remind_at: input.remindAt,
      };
      if (input.resetRemindedAt) {
        payload.reminded_at = null;
      }

      const { data, error: updateError } = await supabase
        .from('tasks')
        .update(payload)
        .eq('id', taskId)
        .eq('user_id', userId)
        .select('*, subject:subjects(*)')
        .single();

      if (updateError || !data) {
        setTasks((prev) => prev.map((item) => (item.id === taskId ? current : item)));
        return { error: updateError?.message ?? 'Impossible de modifier le devoir' };
      }

      const saved = data as Task;
      setTasks((prev) => prev.map((item) => (item.id === taskId ? saved : item)));
      return { error: null };
    },
    [tasks, userId],
  );

  const deleteTask = useCallback(
    async (taskId: string): Promise<{ error: string | null }> => {
      if (!supabase || !userId) return { error: 'Non connecté' };

      const current = tasks.find((tItem) => tItem.id === taskId);
      if (!current) return { error: null };

      setTasks((prev) => prev.filter((item) => item.id !== taskId));

      if (taskId.startsWith('temp-')) {
        return { error: null };
      }

      const { error: deleteError } = await supabase
        .from('tasks')
        .delete()
        .eq('id', taskId)
        .eq('user_id', userId);

      if (deleteError) {
        setTasks((prev) => [...prev, current]);
        return { error: deleteError.message };
      }

      return { error: null };
    },
    [tasks, userId],
  );

  return {
    tasks,
    loading,
    error,
    refetch: fetchTasks,
    addTask,
    toggleTask,
    updateTask,
    deleteTask,
  };
}
