import test from 'node:test';
import assert from 'node:assert/strict';
import {validAnalyticsRange} from '../src/lib/analytics.ts';

test('analytics range validation rejects impossible calendar dates and out-of-range spans', () => {
  assert.equal(validAnalyticsRange({from:'2027-02-15',to:'2027-02-15'}), true);
  assert.equal(validAnalyticsRange({from:'2027-02-01',to:'2027-03-03'}), true);
  assert.equal(validAnalyticsRange({from:'2028-02-29',to:'2028-02-29'}), true);
  assert.equal(validAnalyticsRange({from:'2027-02-01',to:'2027-03-04'}), false);
  assert.equal(validAnalyticsRange({from:'2027-02-16',to:'2027-02-15'}), false);
  assert.equal(validAnalyticsRange({from:'2027-02-30',to:'2027-03-02'}), false);
  assert.equal(validAnalyticsRange({from:'2027-02-29',to:'2027-03-01'}), false);
  assert.equal(validAnalyticsRange({from:'2027-04-31',to:'2027-05-01'}), false);
  assert.equal(validAnalyticsRange({from:'',to:'2027-02-15'}), false);
});
