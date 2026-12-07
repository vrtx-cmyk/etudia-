import assert from 'node:assert/strict';
import test from 'node:test';
import { extractFunctionErrorMessage, isInAppBrowser, isIosDevice } from './push.ts';

test('isInAppBrowser detects Instagram, Facebook, TikTok and Android WebView', () => {
  assert.equal(
    isInAppBrowser(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21F90 Instagram 330.0.0',
    ),
    true,
  );
  assert.equal(
    isInAppBrowser(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 [FBAN/FBIOS;FBAV/460.0]',
    ),
    true,
  );
  assert.equal(
    isInAppBrowser(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36',
    ),
    true,
  );

  // Regular Safari & Chrome should not trigger in-app browser warning
  assert.equal(
    isInAppBrowser(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    ),
    false,
  );
  assert.equal(
    isInAppBrowser(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
    ),
    false,
  );
});

test('isIosDevice detects iPhone, iPad and iPadOS desktop UA', () => {
  assert.equal(isIosDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X)', 5), true);
  assert.equal(isIosDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), true);
  assert.equal(isIosDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0), false);
  assert.equal(isIosDevice('Mozilla/5.0 (Linux; Android 14; Pixel 8)', 5), false);
});

test('extractFunctionErrorMessage reads JSON error body from error.context Response', async () => {
  const response = new Response(
    JSON.stringify({ error: 'Missing Supabase secret(s): VAPID_PRIVATE_KEY' }),
    { status: 500, headers: { 'Content-Type': 'application/json' } },
  );
  const invokeErr = {
    name: 'FunctionsHttpError',
    message: 'Edge Function returned a non-2xx status code',
    context: response,
  };

  const msg = await extractFunctionErrorMessage(invokeErr, 'Fallback');
  assert.equal(msg, 'Missing Supabase secret(s): VAPID_PRIVATE_KEY');
});
