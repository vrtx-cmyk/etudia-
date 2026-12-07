import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bytesToBase64Url,
  createVapidJwt,
  encryptWebPushPayload,
  validateVapidConfig,
} from '../../supabase/functions/_shared/webpush.ts';

async function generateTestEcP256() {
  const pair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits'],
  );
  const rawPub = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const jwkPriv = await crypto.subtle.exportKey('jwk', pair.privateKey);
  return {
    publicKey: bytesToBase64Url(rawPub),
    privateKey: jwkPriv.d!,
  };
}

test('createVapidJwt produces valid ES256 3-part JWT', async () => {
  const vapidKeys = await generateTestEcP256();
  const jwt = await createVapidJwt(
    'https://fcm.googleapis.com/fcm/send/example-token',
    {
      publicKey: vapidKeys.publicKey,
      privateKey: vapidKeys.privateKey,
      subject: 'mailto:contact@etudia.ma',
    },
    1_796_600_000_000,
  );

  const parts = jwt.split('.');
  assert.equal(parts.length, 3);

  const payload = JSON.parse(
    Buffer.from(parts[1].replaceAll('-', '+').replaceAll('_', '/'), 'base64').toString('utf8'),
  ) as { aud: string; sub: string; exp: number };

  assert.equal(payload.aud, 'https://fcm.googleapis.com');
  assert.equal(payload.sub, 'mailto:contact@etudia.ma');
  assert.equal(payload.exp, 1_796_600_000 + 12 * 3600);
});

test('encryptWebPushPayload builds aes128gcm binary header and ciphertext', async () => {
  const subscriberKeys = await generateTestEcP256();
  const authSecret = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(16)));

  const body = await encryptWebPushPayload(
    JSON.stringify({ title: 'Etudia', body: 'Demain 18:00 · Maths' }),
    subscriberKeys.publicKey,
    authSecret,
  );

  // Header is 16B salt + 4B record size + 1B key len (65) + 65B ephemeral pubkey = 86B + ciphertext
  assert.ok(body.length > 86);
  assert.equal(body[20], 65);
  const rs = new DataView(body.buffer, body.byteOffset + 16, 4).getUint32(0, false);
  assert.equal(rs, 4096);
});

test('validateVapidConfig detects missing secrets, bad subject, and accepts valid config', async () => {
  const keys = await generateTestEcP256();
  assert.equal(
    validateVapidConfig({ publicKey: '', privateKey: keys.privateKey, subject: '' }),
    'Missing Supabase secret(s): VAPID_PUBLIC_KEY, VAPID_SUBJECT',
  );
  assert.equal(
    validateVapidConfig({
      publicKey: keys.publicKey,
      privateKey: keys.privateKey,
      subject: 'contact@etudia.ma',
    }),
    'Invalid VAPID_SUBJECT: must start with "mailto:" or "https://"',
  );
  assert.equal(
    validateVapidConfig({
      publicKey: keys.publicKey,
      privateKey: keys.privateKey,
      subject: 'mailto:contact@etudia.ma',
    }),
    null,
  );
});
