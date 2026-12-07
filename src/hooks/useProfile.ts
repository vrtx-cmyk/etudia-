import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Profile } from '../types/database';

export interface UpdateProfileInput {
  first_name: string;
  default_reminder_time: string;
  email_reminders: boolean;
  timezone: string;
}

export function useProfile(userId: string | undefined) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(userId));
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = useCallback(async () => {
    if (!supabase || !userId) {
      setProfile(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const { data, error: queryError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (queryError) {
      setError(queryError.message);
      setLoading(false);
      return;
    }

    setProfile(data as Profile | null);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  const updateProfile = useCallback(
    async (input: UpdateProfileInput): Promise<{ error: string | null }> => {
      if (!supabase || !userId || !profile) {
        return { error: 'Profil introuvable' };
      }

      const previous = profile;
      const optimistic: Profile = {
        ...profile,
        first_name: input.first_name.trim(),
        default_reminder_time: input.default_reminder_time,
        email_reminders: input.email_reminders,
        timezone: input.timezone,
      };

      setProfile(optimistic);

      const { data, error: updateErr } = await supabase
        .from('profiles')
        .update({
          first_name: optimistic.first_name,
          default_reminder_time: optimistic.default_reminder_time,
          email_reminders: optimistic.email_reminders,
          timezone: optimistic.timezone,
        })
        .eq('id', userId)
        .select('*')
        .single();

      if (updateErr || !data) {
        setProfile(previous);
        return { error: updateErr?.message ?? 'Erreur lors de la mise à jour' };
      }

      setProfile(data as Profile);
      return { error: null };
    },
    [profile, userId],
  );

  return { profile, loading, error, refetch: fetchProfile, updateProfile };
}
