import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCsp,originOf,securityHeaders} from '../src/lib/securityHeaders.ts';

test('production CSP uses nonces, strict-dynamic, exact HTTPS origins and no unsafe script escapes',()=>{
  const apiOrigin=originOf('https://api.yantra.example/path');
  const authOrigin=originOf('https://auth.yantra.example/neondb/auth');
  const csp=buildCsp({nonce:'abc123',production:true,apiOrigin,authOrigin});
  assert.match(csp,/script-src 'self' 'nonce-abc123' 'strict-dynamic'(;|$)/);
  assert.doesNotMatch(csp,/script-src[^;]*unsafe-inline/);
  assert.doesNotMatch(csp,/'unsafe-eval'/);
  assert.match(csp,/style-src 'self' 'unsafe-inline'/);
  assert.match(csp,/connect-src 'self' https:\/\/api\.yantra\.example https:\/\/auth\.yantra\.example;?/);
  assert.match(csp,/object-src 'none'/);
  assert.match(csp,/frame-ancestors 'none'/);
  assert.match(csp,/upgrade-insecure-requests/);
  const insecure=buildCsp({nonce:'abc123',production:true,apiOrigin:'http://api.example.org',authOrigin:'http://auth.example.org'});
  assert.doesNotMatch(insecure,/http:\/\/api\.example\.org/);
  assert.doesNotMatch(insecure,/http:\/\/auth\.example\.org/);
});
test('development CSP allows eval and local connections without wildcard production origins',()=>{
  const csp=buildCsp({nonce:'dev',production:false,apiOrigin:'http://localhost:8080',authOrigin:'https://auth.example.org'});
  assert.match(csp,/'unsafe-eval'/);
  assert.match(csp,/http:\/\/localhost:\*/);
  assert.match(csp,/ws:\/\/localhost:\*/);
  assert.match(csp,/'nonce-dev'/);
  assert.doesNotMatch(csp,/upgrade-insecure-requests/);
});
test('security headers enforce sniffing, framing, referrer, permissions, noindex and HSTS in production',()=>{
  const prod=securityHeaders(true);
  assert.equal(prod['X-Content-Type-Options'],'nosniff');
  assert.equal(prod['X-Frame-Options'],'DENY');
  assert.equal(prod['Referrer-Policy'],'strict-origin-when-cross-origin');
  assert.match(prod['Permissions-Policy'],/camera=\(\)/);
  assert.equal(prod['Cross-Origin-Resource-Policy'],'same-origin');
  assert.match(prod['X-Robots-Tag'],/noindex/);
  assert.match(prod['Strict-Transport-Security'],/max-age=31536000/);
  const dev=securityHeaders(false);
  assert.equal(dev['Strict-Transport-Security'],undefined);
});
