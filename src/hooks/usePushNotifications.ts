import { useCallback, useEffect, useState } from 'react';
import { t } from '../i18n';
import { pushConfig } from '../lib/config';
import {
  arrayBufferToBase64Url,
  extractFunctionErrorMessage,
  isIosNotInstalled,
  isPushSupported,
  urlBase64ToUint8Array,
} from '../lib/push';
import { supabase } from '../lib/supabase';

export function usePushNotifications(userId: string | undefined) {
  const [supported] = useState(() => isPushSupported());
  const [iosNeedsInstall] = useState(() => isIosNotInstalled());
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default',
  );
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const refreshSubscriptionState = useCallback(async () => {
    if (!supported || iosNeedsInstall || !supabase || !userId) {
      setIsSubscribed(false);
      return;
    }

    setChecking(true);
    try {
      setPermission(Notification.permission);
      if (Notification.permission !== 'granted') {
        setIsSubscribed(false);
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      if (!existing) {
        setIsSubscribed(false);
        return;
      }

      const { data, error: queryErr } = await supabase
        .from('push_subscriptions')
        .select('id')
        .eq('user_id', userId)
        .eq('endpoint', existing.endpoint)
        .maybeSingle();

      if (queryErr) {
        setIsSubscribed(false);
        return;
      }

      setIsSubscribed(Boolean(data));
    } catch {
      setIsSubscribed(false);
    } finally {
      setChecking(false);
    }
  }, [supported, iosNeedsInstall, userId]);

  useEffect(() => {
    void refreshSubscriptionState();
  }, [refreshSubscriptionState]);

  const enablePush = useCallback(async () => {
    setError(null);
    setStatusMessage(null);

    if (!supported || !supabase || !userId) {
      setError(t.settings.pushUnsupported);
      return;
    }
    if (!pushConfig.vapidPublicKey) {
      setError(t.settings.pushNotConfigured);
      return;
    }

    setBusy(true);
    try {
      const nextPermission = await Notification.requestPermission();
      setPermission(nextPermission);

      if (nextPermission !== 'granted') {
        setError(t.settings.pushPermissionDenied);
        setIsSubscribed(false);
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(pushConfig.vapidPublicKey),
        });
      }

      const p256dh = arrayBufferToBase64Url(subscription.getKey('p256dh'));
      const auth = arrayBufferToBase64Url(subscription.getKey('auth'));
      if (!p256dh || !auth) {
        setError(t.common.genericError);
        return;
      }

      const { error: upsertErr } = await supabase.from('push_subscriptions').upsert(
        {
          user_id: userId,
          endpoint: subscription.endpoint,
          p256dh,
          auth,
        },
        { onConflict: 'endpoint' },
      );

      if (upsertErr) {
        setError(upsertErr.message);
        return;
      }

      setIsSubscribed(true);
      setStatusMessage(t.settings.pushEnabledSuccess);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.genericError);
    } finally {
      setBusy(false);
    }
  }, [supported, userId]);

  const disablePush = useCallback(async () => {
    setError(null);
    setStatusMessage(null);
    if (!supabase || !userId) return;

    setBusy(true);
    try {
      let endpointToDelete: string | null = null;
      if (supported) {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          endpointToDelete = subscription.endpoint;
          await subscription.unsubscribe();
        }
      }

      const deleteQuery = supabase
        .from('push_subscriptions')
        .delete()
        .eq('user_id', userId);

      const { error: delErr } = endpointToDelete
        ? await deleteQuery.eq('endpoint', endpointToDelete)
        : await deleteQuery;

      if (delErr) {
        setError(delErr.message);
        return;
      }

      setIsSubscribed(false);
      setStatusMessage(t.settings.pushDisabledSuccess);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.genericError);
    } finally {
      setBusy(false);
    }
  }, [supported, userId]);

  const sendTestPush = useCallback(async () => {
    setError(null);
    setStatusMessage(null);
    if (!supabase) return;

    setTesting(true);
    try {
      const { data, error: invokeErr } = await supabase.functions.invoke('send-test-push');
      if (invokeErr) {
        const detailedError = await extractFunctionErrorMessage(
          invokeErr,
          t.settings.testPushFailed,
        );
        setError(detailedError);
        return;
      }

      const payload = data as { sent?: number; error?: string; errors?: string[] } | null;
      const sent = payload?.sent ?? 0;
      if (sent > 0) {
        setStatusMessage(t.settings.testPushSent);
      } else {
        setError(
          payload?.error ||
            (Array.isArray(payload?.errors) && payload.errors.length > 0
              ? payload.errors.join(' | ')
              : t.settings.testPushFailed),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.settings.testPushFailed);
    } finally {
      setTesting(false);
    }
  }, []);

  return {
    supported,
    iosNeedsInstall,
    vapidConfigured: Boolean(pushConfig.vapidPublicKey),
    permission,
    isSubscribed,
    checking,
    busy,
    testing,
    error,
    statusMessage,
    clearMessages: () => {
      setError(null);
      setStatusMessage(null);
    },
    enablePush,
    disablePush,
    sendTestPush,
  };
}

export type PushNotificationsState = ReturnType<typeof usePushNotifications>;
