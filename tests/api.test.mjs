import test from 'node:test';
import assert from 'node:assert/strict';
import {ApiError,errorMessage,isAbortError,capacityConflict,venueClashes,venueBookingConflicts,validationDetails,createApi} from '../src/lib/api.ts';

const success=(data)=>Response.json({success:true,data});
const failure=(status,code,message,data)=>Response.json({success:false,code,message,...(data!==undefined?{data}:{})},{status});

test('maps validation details including root _form and nested values', () => {
  const error=new ApiError(400,'VALIDATION_ERROR','Validation failed',{_form:['Invalid UUID'],poc_contact:['Invalid input'],details:{workshop_outcome:['Required']}});
  assert.deepEqual(validationDetails(error.details),{form:['Invalid UUID'],fields:['poc contact: Invalid input','details: workshop outcome: Required']});
  const message=errorMessage(error);
  assert.match(message,/^Invalid UUID/);
  assert.match(message,/poc contact: Invalid input/);
  assert.doesNotMatch(message,/\[object Object\]/);
  assert.ok(message.indexOf(' form:')===-1);
});
test('maps backend error codes before generic status handling', () => {
  assert.match(errorMessage(new ApiError(503,'DATABASE_BUSY','busy')),/busy/i);
  assert.match(errorMessage(new ApiError(503,'DATABASE_UNAVAILABLE','unavailable')),/unavailable/i);
  assert.match(errorMessage(new ApiError(409,'WRITE_CONFLICT','conflict')),/changed since you loaded/i);
  assert.match(errorMessage(new ApiError(409,'BOOKING_STALE','stale')),/Refresh the schedule/i);
  assert.match(errorMessage(new ApiError(429,'RATE_LIMITED','slow',undefined,{retryAfter:'12'})),/12 seconds/);
  assert.match(errorMessage(new ApiError(403,'FORBIDDEN_DOMAIN','no')),/VIT institutional/);
  assert.match(errorMessage(new ApiError(403,'EMAIL_NOT_VERIFIED','no')),/Verify/);
  assert.match(errorMessage(new ApiError(403,'CORS_DENIED','no')),/origin is not allowed/);
  assert.match(errorMessage(new ApiError(400,'INVALID_DOCUMENT_KIND','bad')),/Unsupported attachment/);
  assert.match(errorMessage(new ApiError(409,'VENUE_CAPACITY','cap',{capacity:40,expected_capacity:60})),/40.*60/);
  assert.match(errorMessage(new ApiError(409,'VENUE_HAS_BOOKINGS','booked',{bookings:[{id:'a',event_title:'A',start_at:'x',end_at:'y'}]})),/1 approved booking/);
  assert.equal(isAbortError(new DOMException('Aborted','AbortError')),true);
  assert.equal(isAbortError(new Error('other')),false);
});
test('extracts structured conflict details', () => {
  const capacity=capacityConflict(new ApiError(409,'VENUE_CAPACITY','cap',{capacity:40,expected_capacity:60}));
  assert.deepEqual(capacity,{capacity:40,expected_capacity:60});
  const clashes=venueClashes(new ApiError(409,'VENUE_CLASH','clash',{clashes:[{id:'a',event_title:'A',start_at:'s',end_at:'e'}]}));
  assert.equal(clashes.length,1);
  const bookings=venueBookingConflicts(new ApiError(409,'VENUE_HAS_BOOKINGS','book',{bookings:[{id:'a',event_title:'A',start_at:'s',end_at:'e',expected_capacity:10,preferred_venue:'Room'}]}));
  assert.equal(bookings.length,1);
});

function makeApi(overrides={}){
  let calls=0,sessionLost=0,permissionLost=0,tokens=0;
  const auth={token:async()=>{tokens++;if(overrides.tokenError)throw overrides.tokenError;return 'tok';}};
  const fetcher=async(url,init)=>{
    calls++;
    if(overrides.fetcher)return overrides.fetcher(url,init,calls);
    return success({url:String(url),method:init.method});
  };
  const api=createApi('https://api.example.org',auth,()=>{sessionLost++;},fetcher,()=>{permissionLost++;});
  return {api,stats:()=>({calls,sessionLost,permissionLost,tokens})};
}
test('sends bearer auth, no-store, credentials omit and rejects invalid analytics ranges locally', async () => {
  let seen;
  const {api}=makeApi({fetcher:async(url,init)=>{seen={url:String(url),init};return success({ok:true});}});
  await api.proposal('00000000-0000-4000-8000-000000000001');
  assert.equal(seen.url,'https://api.example.org/api/v1/proposal/00000000-0000-4000-8000-000000000001');
  assert.equal(seen.init.cache,'no-store');
  assert.equal(seen.init.credentials,'omit');
  assert.equal(new Headers(seen.init.headers).get('Authorization'),'Bearer tok');
  const local=makeApi();
  await assert.rejects(()=>local.api.analytics({from:'2027-02-30',to:'2027-03-01'}),error=>error instanceof ApiError&&error.code==='VALIDATION_ERROR');
  assert.equal(local.stats().calls,0);
});
test('distinguishes auth network failures from signed-out sessions', async () => {
  const network=makeApi({tokenError:new Error('fetch failed')});
  await assert.rejects(()=>network.api.options(),error=>error instanceof ApiError&&error.code==='NETWORK_ERROR');
  assert.equal(network.stats().sessionLost,0);
  const signedOut=makeApi({tokenError:new Error('Sign in required')});
  await assert.rejects(()=>signedOut.api.options(),error=>error instanceof ApiError&&error.status===401);
  assert.equal(signedOut.stats().sessionLost,1);
});
test('retries once with a fresh token on 401 and expires only after a second 401', async () => {
  let responses=[failure(401,'UNAUTHORIZED','expired'),success({ok:true})];
  const {api,stats}=makeApi({fetcher:async()=>responses.shift()});
  assert.deepEqual(await api.options(),{ok:true});
  assert.equal(stats().tokens,2);
  assert.equal(stats().sessionLost,0);
  responses=[failure(401,'UNAUTHORIZED','expired'),failure(401,'UNAUTHORIZED','expired')];
  await assert.rejects(()=>api.options(),error=>error instanceof ApiError&&error.status===401);
  assert.equal(stats().sessionLost,1);
});
test('only FORBIDDEN triggers permission loss and admin/status is exempt', async () => {
  const forbidden=makeApi({fetcher:async()=>failure(403,'FORBIDDEN','Admin only')});
  await assert.rejects(()=>forbidden.api.options());
  assert.equal(forbidden.stats().permissionLost,1);
  for(const code of ['FORBIDDEN_DOMAIN','EMAIL_NOT_VERIFIED','CORS_DENIED']){
    const other=makeApi({fetcher:async()=>failure(403,code,'no')});
    await assert.rejects(()=>other.api.options());
    assert.equal(other.stats().permissionLost,0,code);
  }
  const status=makeApi({fetcher:async()=>failure(403,'FORBIDDEN','no')});
  await assert.rejects(()=>status.api.accessRole());
  assert.equal(status.stats().permissionLost,0);
});
test('dedupes GETs, detaches pending GETs on mutation, and aborts them on reset', async () => {
  const resolvers=[];
  const fetcher=(url,init)=>new Promise((resolve,reject)=>{
    init?.signal?.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true});
    resolvers.push(()=>resolve(success({url:String(url)})));
  });
  const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
  const {api,stats}=makeApi({fetcher});
  const first=api.options(),second=api.options();
  await tick();
  assert.equal(stats().calls,1);
  resolvers.shift()();
  const [one,two]=await Promise.all([first,second]);
  assert.deepEqual(one,{url:'https://api.example.org/api/v1/admin/options'});
  assert.deepEqual(two,one);
  const pending=api.list({page:1});await tick();
  assert.equal(stats().calls,2);
  const moved=api.featured('00000000-0000-4000-8000-000000000001',1);await tick();
  assert.equal(stats().calls,3);
  resolvers[1]();
  await moved;
  resolvers[0]();
  await pending;
  const fresh=api.list({page:1});await tick();
  assert.equal(stats().calls,4,'new GET must not reuse a pre-mutation in-flight request');
  api.reset?.();
  await assert.rejects(()=>fresh,error=>isAbortError(error));
});
test('normalizes binary MIME types and rejects mismatches', async () => {
  const ok=makeApi({fetcher:async()=>new Response(new Blob(['png'],{type:'image/png'}),{headers:{'Content-Type':' IMAGE/PNG ; charset=binary'}})});
  const blob=await ok.api.logo('00000000-0000-4000-8000-000000000001');
  assert.equal(blob.size,3);
  const bad=makeApi({fetcher:async()=>new Response('x',{headers:{'Content-Type':'text/html'}})});
  await assert.rejects(()=>bad.api.logo('00000000-0000-4000-8000-000000000001'),error=>error instanceof ApiError&&error.code==='LOGO_UNAVAILABLE');
});
test('captures Retry-After on failures and rejects missing pair analytics', async () => {
  const limited=makeApi({fetcher:async()=>new Response(JSON.stringify({success:false,code:'RATE_LIMITED',message:'slow'}),{status:429,headers:{'Content-Type':'application/json','Retry-After':'7'}})});
  await assert.rejects(()=>limited.api.options(),error=>error.retryAfter===7);
  const analytics=makeApi({fetcher:async()=>failure(400,'VALIDATION_ERROR','bad')});
  await assert.rejects(()=>analytics.api.analytics({from:'2027-02-15',to:''}),error=>error.code==='VALIDATION_ERROR');
  assert.equal(analytics.stats().calls,0);
});

test('detaches pending GETs after failed mutations and preserves 401 error bodies', async () => {
  const resolvers=[];
  const fetcher=(url,init)=>{
    if(init.method==='PUT')return Promise.resolve(failure(409,'WRITE_CONFLICT','conflict'));
    return new Promise((resolve,reject)=>{
      init.signal?.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true});
      resolvers.push(()=>resolve(success({ok:true})));
    });
  };
  const pendingApi=makeApi({fetcher});
  const pending=pendingApi.api.list({page:1});
  await new Promise(resolve=>setTimeout(resolve,0));
  await assert.rejects(()=>pendingApi.api.featured('00000000-0000-4000-8000-000000000001',1),error=>error.code==='WRITE_CONFLICT');
  const fresh=pendingApi.api.list({page:1});
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(pendingApi.stats().calls,3,'failed mutation detaches the old in-flight GET');
  resolvers[0]();
  assert.deepEqual(await pending,{ok:true});
  resolvers[1]();
  assert.deepEqual(await fresh,{ok:true});
  const expired=makeApi({fetcher:async()=>failure(401,'UNAUTHORIZED','Token expired')});
  await assert.rejects(()=>expired.api.options(),error=>error instanceof ApiError&&error.status===401&&error.code==='UNAUTHORIZED'&&error.message==='Token expired');
  assert.equal(expired.stats().sessionLost,1);
});
test('request timeouts abort the underlying fetch signal', async () => {
  let aborted=false;
  const original=globalThis.setTimeout;
  globalThis.setTimeout=((handler,ms,...rest)=>original(handler,ms===30_000?5:ms,...rest));
  try{
    const {api}=makeApi({fetcher:(url,init)=>new Promise((resolve,reject)=>{
      init.signal?.addEventListener('abort',()=>{aborted=true;reject(new DOMException('Aborted','AbortError'));},{once:true});
    })});
    await assert.rejects(()=>api.options(),error=>error instanceof ApiError&&error.code==='NETWORK_ERROR'&&/timed out/i.test(error.message));
    assert.equal(aborted,true);
  }finally{globalThis.setTimeout=original;}
});
test('maps venue clash and forward-compatible rate limit unavailable errors', () => {
  assert.match(errorMessage(new ApiError(409,'VENUE_CLASH','Venue and time clash')),/conflicting events/i);
  assert.match(errorMessage(new ApiError(503,'RATE_LIMIT_UNAVAILABLE','counter unavailable')),/Rate limiting is temporarily unavailable/i);
});
