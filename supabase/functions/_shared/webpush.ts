export interface PushSubscriptionRecord {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface WebPushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export interface SendPushResult {
  ok: boolean;
  status: number;
  expired: boolean;
  error?: string;
}

const textEncoder = new TextEncoder();

export function base64UrlToBytes(input: string): Uint8Array {
  const cleaned = input.trim().replace(/^["']|["']$/g, '').replace(/=+$/, '');
  const normalized = cleaned.replace(/-/g, '+').replace(/_/g, '/');
  const padding = '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(normalized + padding);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function hmacSha256(keyBytes: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(keyBytes),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, toArrayBuffer(data));
  return new Uint8Array(sig);
}

async function hkdfExtract(salt: Uint8Array, ikm: Uint8Array): Promise<Uint8Array> {
  return hmacSha256(salt, ikm);
}

async function hkdfExpand(
  prk: Uint8Array,
  info: Uint8Array,
  length: number,
): Promise<Uint8Array> {
  const input = concatBytes(info, new Uint8Array([1]));
  const okm = await hmacSha256(prk, input);
  return okm.slice(0, length);
}

export function validateVapidConfig(vapid: VapidConfig): string | null {
  const missing: string[] = [];
  if (!vapid.publicKey.trim()) missing.push('VAPID_PUBLIC_KEY');
  if (!vapid.privateKey.trim()) missing.push('VAPID_PRIVATE_KEY');
  if (!vapid.subject.trim()) missing.push('VAPID_SUBJECT');
  if (missing.length > 0) {
    return `Missing Supabase secret(s): ${missing.join(', ')}`;
  }

  if (!vapid.subject.startsWith('mailto:') && !vapid.subject.startsWith('https://')) {
    return 'Invalid VAPID_SUBJECT: must start with "mailto:" or "https://"';
  }

  try {
    const pubBytes = base64UrlToBytes(vapid.publicKey);
    if (pubBytes.length !== 65 || pubBytes[0] !== 4) {
      return `Invalid VAPID_PUBLIC_KEY format (got ${pubBytes.length} bytes, expected 65-byte uncompressed P-256 key)`;
    }
  } catch (err) {
    return `Invalid VAPID_PUBLIC_KEY encoding: ${err instanceof Error ? err.message : String(err)}`;
  }

  try {
    const privBytes = base64UrlToBytes(vapid.privateKey);
    if (privBytes.length !== 32) {
      return `Invalid VAPID_PRIVATE_KEY format (got ${privBytes.length} bytes, expected 32-byte P-256 private key)`;
    }
  } catch (err) {
    return `Invalid VAPID_PRIVATE_KEY encoding: ${err instanceof Error ? err.message : String(err)}`;
  }

  return null;
}

export async function createVapidJwt(
  endpoint: string,
  vapid: VapidConfig,
  nowMs = Date.now(),
): Promise<string> {
  const url = new URL(endpoint);
  const audience = `${url.protocol}//${url.host}`;
  const exp = Math.floor(nowMs / 1000) + 12 * 3600;

  const headerJson = JSON.stringify({ typ: 'JWT', alg: 'ES256' });
  const payloadJson = JSON.stringify({
    aud: audience,
    exp,
    sub: vapid.subject,
  });

  const signingInput = `${bytesToBase64Url(textEncoder.encode(headerJson))}.${bytesToBase64Url(
    textEncoder.encode(payloadJson),
  )}`;

  const pubBytes = base64UrlToBytes(vapid.publicKey);
  if (pubBytes.length !== 65 || pubBytes[0] !== 4) {
    throw new Error('Invalid VAPID_PUBLIC_KEY format (expected 65-byte uncompressed P-256 key)');
  }

  const privBytes = base64UrlToBytes(vapid.privateKey);
  if (privBytes.length !== 32) {
    throw new Error('Invalid VAPID_PRIVATE_KEY format (expected 32-byte P-256 private key)');
  }

  const x = bytesToBase64Url(pubBytes.slice(1, 33));
  const y = bytesToBase64Url(pubBytes.slice(33, 65));
  const d = bytesToBase64Url(privBytes);

  const signingKey = await crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x,
      y,
      d,
      ext: true,
    },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );

  const signatureBuffer = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    signingKey,
    toArrayBuffer(textEncoder.encode(signingInput)),
  );

  const signatureB64 = bytesToBase64Url(new Uint8Array(signatureBuffer));
  return `${signingInput}.${signatureB64}`;
}

export async function encryptWebPushPayload(
  payloadText: string,
  p256dhB64Url: string,
  authB64Url: string,
): Promise<Uint8Array> {
  const uaPubBytes = base64UrlToBytes(p256dhB64Url);
  const authBytes = base64UrlToBytes(authB64Url);

  if (uaPubBytes.length !== 65 || uaPubBytes[0] !== 4) {
    throw new Error('Invalid subscription p256dh key');
  }
  if (authBytes.length < 16) {
    throw new Error('Invalid subscription auth secret');
  }

  const asKeyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits'],
  );

  const asPubBytes = new Uint8Array(
    await crypto.subtle.exportKey('raw', asKeyPair.publicKey),
  );

  const uaPubKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(uaPubBytes),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );

  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: uaPubKey },
      asKeyPair.privateKey,
      256,
    ),
  );

  const prkKey = await hkdfExtract(authBytes, sharedSecret);
  const infoIkm = concatBytes(
    textEncoder.encode('WebPush: info\0'),
    uaPubBytes,
    asPubBytes,
  );
  const ikm = await hkdfExpand(prkKey, infoIkm, 32);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hkdfExtract(salt, ikm);
  const cek = await hkdfExpand(
    prk,
    textEncoder.encode('Content-Encoding: aes128gcm\0'),
    16,
  );
  const nonce = await hkdfExpand(
    prk,
    textEncoder.encode('Content-Encoding: nonce\0'),
    12,
  );

  const paddedPlaintext = concatBytes(
    textEncoder.encode(payloadText),
    new Uint8Array([2]),
  );

  const aesKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(cek),
    { name: 'AES-GCM' },
    false,
    ['encrypt'],
  );

  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(nonce) },
      aesKey,
      toArrayBuffer(paddedPlaintext),
    ),
  );

  const recordSize = new Uint8Array(4);
  new DataView(recordSize.buffer).setUint32(0, 4096, false);

  return concatBytes(
    salt,
    recordSize,
    new Uint8Array([asPubBytes.length]),
    asPubBytes,
    ciphertext,
  );
}

export async function sendWebPush(
  subscription: PushSubscriptionRecord,
  payload: WebPushPayload,
  vapid: VapidConfig,
): Promise<SendPushResult> {
  const normalizedPubKey = bytesToBase64Url(base64UrlToBytes(vapid.publicKey));
  const jwt = await createVapidJwt(subscription.endpoint, vapid);
  const bodyBytes = await encryptWebPushPayload(
    JSON.stringify(payload),
    subscription.p256dh,
    subscription.auth,
  );

  const response = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jwt}, k=${normalizedPubKey}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400',
      Urgency: 'normal',
    },
    body: toArrayBuffer(bodyBytes),
  });

  if (response.ok) {
    return { ok: true, status: response.status, expired: false };
  }

  const errText = await response.text().catch(() => '');
  const detail = errText.trim() || response.statusText || 'Empty response body';
  return {
    ok: false,
    status: response.status,
    expired: response.status === 404 || response.status === 410,
    error: `Push service error (${response.status}): ${detail}`,
  };
}
