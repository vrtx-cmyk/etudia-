import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
import { corsHeaders, jsonResponse, stripWrappingQuotes } from '../_shared/cors.ts';
import {
  sendWebPush,
  validateVapidConfig,
  type PushSubscriptionRecord,
  type VapidConfig,
} from '../_shared/webpush.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = stripWrappingQuotes(Deno.env.get('SUPABASE_URL'));
    const serviceRoleKey = stripWrappingQuotes(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));
    if (!supabaseUrl) {
      const msg = 'Missing SUPABASE_URL secret on server';
      console.error('[send-test-push]', msg);
      return jsonResponse({ error: msg }, 500);
    }
    if (!serviceRoleKey) {
      const msg = 'Missing SUPABASE_SERVICE_ROLE_KEY secret on server';
      console.error('[send-test-push]', msg);
      return jsonResponse({ error: msg }, 500);
    }

    const vapid: VapidConfig = {
      publicKey: stripWrappingQuotes(Deno.env.get('VAPID_PUBLIC_KEY')),
      privateKey: stripWrappingQuotes(Deno.env.get('VAPID_PRIVATE_KEY')),
      subject: stripWrappingQuotes(Deno.env.get('VAPID_SUBJECT')),
    };

    const vapidError = validateVapidConfig(vapid);
    if (vapidError) {
      console.error('[send-test-push]', vapidError);
      return jsonResponse({ error: vapidError }, 500);
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error('[send-test-push] Missing Authorization header');
      return jsonResponse({ error: 'Missing Authorization header' }, 401);
    }

    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      console.error('[send-test-push] Empty Bearer token in Authorization header');
      return jsonResponse({ error: 'Invalid Authorization header (empty Bearer token)' }, 401);
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const {
      data: { user },
      error: authErr,
    } = await supabaseAdmin.auth.getUser(token);

    if (authErr || !user) {
      const msg = authErr?.message
        ? `Invalid user: ${authErr.message}`
        : 'Invalid user: token rejected by Supabase Auth';
      console.error('[send-test-push]', msg);
      return jsonResponse({ error: msg }, 401);
    }

    const { data: subscriptions, error: subsErr } = await supabaseAdmin
      .from('push_subscriptions')
      .select('id, user_id, endpoint, p256dh, auth')
      .eq('user_id', user.id);

    if (subsErr) {
      console.error('[send-test-push] push_subscriptions query error:', subsErr);
      return jsonResponse({ error: `Database error: ${subsErr.message}` }, 500);
    }

    const subs = (subscriptions ?? []) as PushSubscriptionRecord[];
    if (subs.length === 0) {
      const msg = 'No push subscription found in push_subscriptions for this user';
      console.error('[send-test-push]', msg, { userId: user.id });
      return jsonResponse({ error: msg }, 400);
    }

    let sent = 0;
    const expiredIds: string[] = [];
    const errors: string[] = [];

    for (const sub of subs) {
      try {
        const res = await sendWebPush(
          sub,
          {
            title: 'Etudia',
            body: 'Les notifications push fonctionnent ! Bon courage pour vos révisions.',
            url: '/',
            tag: 'etudia-test',
          },
          vapid,
        );

        if (res.ok) {
          sent += 1;
        } else {
          if (res.expired) expiredIds.push(sub.id);
          if (res.error) {
            console.error('[send-test-push] Push failure for endpoint:', sub.endpoint, res.error);
            errors.push(res.error);
          }
        }
      } catch (pushErr) {
        const msg =
          pushErr instanceof Error ? pushErr.message : `Unexpected push error: ${String(pushErr)}`;
        console.error('[send-test-push] sendWebPush threw for endpoint:', sub.endpoint, pushErr);
        errors.push(msg);
      }
    }

    if (expiredIds.length > 0) {
      const { error: delErr } = await supabaseAdmin
        .from('push_subscriptions')
        .delete()
        .in('id', expiredIds);
      if (delErr) {
        console.error('[send-test-push] Failed deleting expired subscriptions:', delErr);
      }
    }

    if (sent === 0) {
      const errorMessage = errors.join(' | ') || 'Push delivery failed with unknown error';
      return jsonResponse(
        {
          error: errorMessage,
          sent,
          deleted: expiredIds.length,
          total: subs.length,
          errors,
        },
        502,
      );
    }

    return jsonResponse(
      {
        sent,
        deleted: expiredIds.length,
        total: subs.length,
        errors,
      },
      200,
    );
  } catch (err) {
    console.error('[send-test-push] Unhandled exception:', err);
    const msg = err instanceof Error ? err.message : String(err);
    return jsonResponse({ error: `Unhandled server error: ${msg}` }, 500);
  }
});
