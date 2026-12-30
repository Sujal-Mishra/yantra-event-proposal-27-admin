import test from 'node:test';
import assert from 'node:assert/strict';
import {SessionStore} from '../src/lib/session.ts';
import {ApiError} from '../src/lib/api.ts';

const identity={name:'Admin',email:'admin@vit.ac.in'};
const flush=()=>new Promise(resolve=>setTimeout(resolve,0));
function make(overrides={}){
  let resets=0,signOuts=0;
  const auth={
    session:overrides.session??(async()=>identity),
    signIn:async()=>false,
    signOut:overrides.signOut??(async()=>{}),
    token:async()=>'tok',
  };
  const api={
    reset:()=>{resets++;},
    accessRole:overrides.accessRole??(async()=>({isAdmin:true,isSuperAdmin:false})),
    role:async()=>true,
    options:async()=>[],
    list:async()=>({pagination:{page:1,limit:10,total:0,totalPages:0},data:[]}),
    proposal:async()=>{throw new Error('not used');},
    history:async()=>[],
    logo:async()=>new Blob(),
    documents:async()=>[],
    document:async()=>new Blob(),
    status:async()=>{throw new Error('not used');},
    logistics:async()=>{throw new Error('not used');},
    featured:async()=>{throw new Error('not used');},
  };
  const store=new SessionStore(auth,api);
  return {store,stats:()=>({resets,signOuts}),api};
}
test('authorizes admins and denies non-admins', async () => {
  const admin=make();
  await admin.store.verify();
  assert.equal(admin.store.getSnapshot().gate,'authorized');
  assert.equal(admin.store.getSnapshot().identity.email,identity.email);
  const denied=make({accessRole:async()=>({isAdmin:false,isSuperAdmin:false})});
  await denied.store.verify();
  assert.equal(denied.store.getSnapshot().gate,'denied');
  const signedOut=make({session:async()=>null});
  await signedOut.store.verify();
  assert.equal(signedOut.store.getSnapshot().gate,'signed-out');
});
test('transient role-check failures show an error gate and keep identity instead of expiring', async () => {
  const {store}=make({accessRole:async()=>{throw new ApiError(0,'NETWORK_ERROR','Authentication service unreachable');}});
  await store.verify();
  const state=store.getSnapshot();
  assert.equal(state.gate,'error');
  assert.equal(state.identity.email,identity.email);
  assert.match(state.notice,/could not be reached/i);
  const sessionFailure=make({session:async()=>{throw new Error('Unable to restore your session.');}});
  await sessionFailure.store.verify();
  assert.equal(sessionFailure.store.getSnapshot().gate,'error');
  assert.notEqual(sessionFailure.store.getSnapshot().gate,'expired');
});
test('sessionLost is idempotent, resets pending API work and clears identity once', async () => {
  const {store,stats}=make();
  await store.verify();
  store.sessionLost();
  const notice=store.getSnapshot().notice;
  assert.equal(store.getSnapshot().gate,'expired');
  assert.equal(store.getSnapshot().identity,null);
  store.sessionLost();
  assert.equal(stats().resets,1);
  assert.equal(store.getSnapshot().notice,notice);
});
test('recheckPermissions handles demotion, network failures and 401 expiry', async () => {
  let role = {isAdmin:true,isSuperAdmin:true};
  const demotion = make({accessRole:async()=>role});
  await demotion.store.verify();
  assert.equal(demotion.store.getSnapshot().superAdmin,true);
  role = {isAdmin:false,isSuperAdmin:false};
  await demotion.store.recheckPermissions();
  assert.equal(demotion.store.getSnapshot().gate,'denied');

  let failNetwork = false;
  const network = make({accessRole:async()=>{if(failNetwork)throw new ApiError(0,'NETWORK_ERROR','offline');return {isAdmin:true,isSuperAdmin:false};}});
  await network.store.verify();
  assert.equal(network.store.getSnapshot().gate,'authorized');
  failNetwork = true;
  await network.store.recheckPermissions();
  assert.equal(network.store.getSnapshot().gate,'error');
  assert.equal(network.store.getSnapshot().identity.email,identity.email);

  let failExpired = false;
  const expired = make({accessRole:async()=>{if(failExpired)throw new ApiError(401,'UNAUTHORIZED','expired');return {isAdmin:true,isSuperAdmin:false};}});
  await expired.store.verify();
  assert.equal(expired.store.getSnapshot().gate,'authorized');
  failExpired = true;
  await expired.store.recheckPermissions();
  assert.equal(expired.store.getSnapshot().gate,'expired');
  assert.equal(expired.store.getSnapshot().identity,null);
});
test('signOut resets API work and ignores a late verification response', async () => {
  let resolveSession;
  const slow=make({session:()=>new Promise(resolve=>{resolveSession=resolve;})});
  const verifying=slow.store.verify();
  await flush();
  await slow.store.signOut();
  assert.equal(slow.store.getSnapshot().gate,'signed-out');
  resolveSession(identity);
  await verifying;
  assert.equal(slow.store.getSnapshot().gate,'signed-out');
  const normal=make();
  await normal.store.verify();
  await normal.store.signOut();
  assert.equal(normal.stats().resets,1);
  assert.equal(normal.store.getSnapshot().gate,'signed-out');
});
