import test from 'node:test';
import assert from 'node:assert/strict';
import {readRoute,routeHash} from '../src/lib/navigation.ts';

test('reads and writes workspace hashes while rejecting invalid proposal ids', () => {
  const uuid='10000000-0000-4000-8000-000000000001';
  assert.deepEqual(readRoute('#/proposals?status=pending&proposal='+uuid), {view:'proposals',status:'pending',selected:uuid});
  assert.deepEqual(readRoute('#/proposals?status=nonsense&proposal=bad'), {view:'proposals'});
  assert.deepEqual(readRoute('#/unknown'), {view:'overview'});
  assert.deepEqual(readRoute('#/venues?proposal='+uuid), {view:'venues'});
  assert.equal(routeHash({view:'proposals',status:'pending',selected:uuid}), '#/proposals?status=pending&proposal='+uuid);
  assert.equal(routeHash({view:'analytics'}), '#/analytics');
});
