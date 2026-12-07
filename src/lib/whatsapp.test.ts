import assert from 'node:assert/strict';
import test from 'node:test';
import { buildWhatsAppUrl, normalizeMoroccanWhatsApp } from './whatsapp.ts';

test('normalizeMoroccanWhatsApp validates and normalizes Moroccan mobile numbers', () => {
  assert.equal(normalizeMoroccanWhatsApp('0612345678'), '212612345678');
  assert.equal(normalizeMoroccanWhatsApp('07 12 34 56 78'), '212712345678');
  assert.equal(normalizeMoroccanWhatsApp('+212 6 12-34-56-78'), '212612345678');
  assert.equal(normalizeMoroccanWhatsApp('00212612345678'), '212612345678');
  assert.equal(normalizeMoroccanWhatsApp('212522123456'), '212522123456');

  assert.equal(normalizeMoroccanWhatsApp('12345'), null);
  assert.equal(normalizeMoroccanWhatsApp('0812345678'), null);
  assert.equal(normalizeMoroccanWhatsApp('061234567'), null);
});

test('buildWhatsAppUrl encodes message cleanly', () => {
  const url = buildWhatsAppUrl('+212 612345678', 'Salam Youssef');
  assert.equal(url, 'https://wa.me/212612345678?text=Salam%20Youssef');
});
