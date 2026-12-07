import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import {
  sendWebPush,
  type PushSubscriptionRecord,
  type VapidConfig,
} from '../_shared/webpush.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const vapidPublicKey = (Deno.env.get('VAPID_PUBLIC_KEY') ?? '').trim();
  const vapidPrivateKey = (Deno.env.get('VAPID_PRIVATE_KEY') ?? '').trim();
  const vapidSubject = (Deno.env.get('VAPID_SUBJECT') ?? '').trim();

  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(
      JSON.stringify({ error: 'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }

  if (!vapidPublicKey || !vapidPrivateKey || !vapidSubject) {
    return new Response(
      JSON.stringify({ error: 'Missing VAPID secrets on server' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const {
    data: { user },
    error: authErr,
  } = await supabaseAdmin.auth.getUser(token);

  if (authErr || !user) {
    return new Response(JSON.stringify({ error: 'Invalid or expired token' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const { data: subscriptions, error: subsErr } = await supabaseAdmin
    .from('push_subscriptions')
    .select('id, user_id, endpoint, p256dh, auth')
    .eq('user_id', user.id);

  if (subsErr) {
    return new Response(JSON.stringify({ error: subsErr.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const subs = (subscriptions ?? []) as PushSubscriptionRecord[];
  if (subs.length === 0) {
    return new Response(
      JSON.stringify({ error: 'No active push subscription for this user' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }

  const vapid: VapidConfig = {
    publicKey: vapidPublicKey,
    privateKey: vapidPrivateKey,
    subject: vapidSubject,
  };

  let sent = 0;
  const expiredIds: string[] = [];
  const errors: string[] = [];

  for (const sub of subs) {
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
      if (res.error) errors.push(res.error);
    }
  }

  if (expiredIds.length > 0) {
    await supabaseAdmin.from('push_subscriptions').delete().in('id', expiredIds);
  }

  return new Response(
    JSON.stringify({
      sent,
      deleted: expiredIds.length,
      total: subs.length,
      errors,
    }),
    {
      status: sent > 0 ? 200 : 502,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    },
  );
});
