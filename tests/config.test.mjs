import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeAuthUrl,validateApiOrigin} from '../src/lib/config.ts';

test('validates API origins for production and local development', () => {
  assert.equal(validateApiOrigin('https://api.example.org/', true), 'https://api.example.org');
  assert.throws(() => validateApiOrigin('http://api.example.org', true));
  assert.equal(validateApiOrigin('http://localhost:8080', false), 'http://localhost:8080');
  assert.throws(() => validateApiOrigin('http://api.example.org', false));
  for (const bad of ['', 'not a url', 'https://user:pass@api.example.org', 'https://api.example.org/path', 'https://api.example.org?x=1', 'https://api.example.org#x', 'https://your_api.example.org']) {
    assert.throws(() => validateApiOrigin(bad, true), bad);
  }
});
test('validates and normalizes Neon Auth endpoints', () => {
  assert.equal(normalizeAuthUrl('https://ep.neonauth.example/neondb/auth/', true), 'https://ep.neonauth.example/neondb/auth');
  assert.equal(normalizeAuthUrl('http://localhost:8787/api/auth', false), 'http://localhost:8787/api/auth');
  for (const bad of ['', 'https://ep.neonauth.example/neondb', 'http://ep.neonauth.example/auth', 'https://u:p@ep.neonauth.example/auth', 'https://ep.neonauth.example/auth?x=1', 'https://ep.neonauth.example/auth#x', 'https://YOUR_ENDPOINT.neonauth.example/auth']) {
    assert.throws(() => normalizeAuthUrl(bad, true), bad);
  }
});
