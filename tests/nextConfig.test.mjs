import test from 'node:test';
import assert from 'node:assert/strict';
import nextConfig from '../next.config.ts';

test('production config excludes dev routes, disables source maps, and sets security headers', async()=>{
  const config=nextConfig('phase-production-server');
  assert.equal(config.pageExtensions?.includes('dev.tsx'),false);
  assert.equal(config.poweredByHeader,false);
  assert.equal(config.productionBrowserSourceMaps,false);
  assert.equal(config.reactStrictMode,true);
  assert.equal(config.experimental?.serverSourceMaps,false);
  assert.equal(config.enablePrerenderSourceMaps,false);
  assert.equal(typeof config.headers,'function');
  const groups=await config.headers();
  const headers=Object.fromEntries(groups[0].headers.map(item=>[item.key,item.value]));
  assert.equal(headers['Content-Security-Policy'],undefined);
  assert.equal(headers['X-Content-Type-Options'],'nosniff');
  assert.equal(headers['X-Frame-Options'],'DENY');
  assert.match(headers['Strict-Transport-Security'],/max-age=/);
  assert.match(headers['Permissions-Policy'],/camera=\(\)/);
  assert.match(headers['X-Robots-Tag'],/noindex/);
  const pageHeaders=Object.fromEntries(groups[1].headers.map(item=>[item.key,item.value]));
  assert.equal(pageHeaders['Cache-Control'],'private, no-store');
  const dev=nextConfig('phase-development-server');
  assert.equal(dev.pageExtensions?.includes('dev.tsx'),true);
  const devHeaders=Object.fromEntries((await dev.headers())[0].headers.map(item=>[item.key,item.value]));
  assert.equal(devHeaders['Strict-Transport-Security'],undefined);
  assert.equal(devHeaders['X-Frame-Options'],'DENY');
});
