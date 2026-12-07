import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { AdminUserRow, Profile, ProfileStatus } from '../types/database';

export function useAdminUsers(enabled: boolean) {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    if (!supabase || !enabled) {
      setUsers([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const { data, error: rpcErr } = await supabase.rpc('admin_list_users');

    if (rpcErr) {
      setError(rpcErr.message);
      setLoading(false);
      return;
    }

    setUsers((data ?? []) as AdminUserRow[]);
    setLoading(false);
  }, [enabled]);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  const setUserStatus = useCallback(
    async (
      targetId: string,
      newStatus: ProfileStatus,
      months: number | null,
      expiresAt: string | null = null,
    ): Promise<{ error: string | null }> => {
      if (!supabase || !enabled) return { error: 'Non autorisé' };

      setActionError(null);
      const previous = users;

      const optimisticExpiry =
        newStatus === 'approved'
          ? expiresAt ??
            (months && months > 0
              ? new Date(Date.now() + months * 30 * 86_400_000).toISOString()
              : null)
          : null;

      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetId
            ? {
                ...u,
                status: newStatus,
                approved_at: newStatus === 'approved' ? new Date().toISOString() : null,
                plan_expires_at: optimisticExpiry,
              }
            : u,
        ),
      );

      const { data, error: rpcErr } = await supabase.rpc('admin_set_status', {
        target: targetId,
        new_status: newStatus,
        months,
        expires_at: expiresAt,
      });

      if (rpcErr || !data) {
        setUsers(previous);
        const msg = rpcErr?.message ?? 'Erreur lors de la mise à jour du statut';
        setActionError(msg);
        return { error: msg };
      }

      const updated = data as Profile;
      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetId
            ? {
                ...u,
                status: updated.status,
                approved_at: updated.approved_at,
                plan_expires_at: updated.plan_expires_at,
              }
            : u,
        ),
      );

      return { error: null };
    },
    [enabled, users],
  );

  const updateAdminNote = useCallback(
    async (targetId: string, rawNote: string): Promise<{ error: string | null }> => {
      if (!supabase || !enabled) return { error: 'Non autorisé' };

      setActionError(null);
      const cleanNote = rawNote.trim() || null;
      const previous = users;

      setUsers((prev) =>
        prev.map((u) => (u.id === targetId ? { ...u, admin_note: cleanNote } : u)),
      );

      const { error: updateErr } = await supabase
        .from('profiles')
        .update({ admin_note: cleanNote })
        .eq('id', targetId);

      if (updateErr) {
        setUsers(previous);
        setActionError(updateErr.message);
        return { error: updateErr.message };
      }

      return { error: null };
    },
    [enabled, users],
  );

  return {
    users,
    loading,
    error,
    actionError,
    clearActionError: () => setActionError(null),
    refetch: fetchUsers,
    setUserStatus,
    updateAdminNote,
  };
}
