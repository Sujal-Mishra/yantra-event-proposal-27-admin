import test from 'node:test';
import assert from 'node:assert/strict';
import {isIsoDate,todayIST,upcomingCursor,inputToIso,money,dateLabel,timeLabel} from '../src/lib/time.ts';

test('strict ISO calendar date validation rejects normalized impossible dates', () => {
  for (const value of ['2028-02-29','2027-12-31','2027-01-01','2027-04-30']) assert.equal(isIsoDate(value), true, value);
  for (const value of ['2027-02-29','2027-02-30','2027-04-31','2027-13-01','2027-00-10','2027-1-1','2027-01-01T00:00']) assert.equal(isIsoDate(value), false, value);
});
test('IST dates and time labels stay correct around midnight', () => {
  assert.equal(todayIST(new Date('2027-02-14T18:29:59Z')), '2027-02-14');
  assert.equal(todayIST(new Date('2027-02-14T18:30:00Z')), '2027-02-15');
  assert.equal(timeLabel('2027-02-14T18:30:00Z'), '00:00');
  assert.equal(timeLabel('2027-02-15T18:29:00Z'), '23:59');
  assert.ok(dateLabel('2027-02-15T04:30:00Z').includes('15'));
});
test('upcomingCursor preserves the exact instant instead of flooring to the minute', () => {
  assert.equal(upcomingCursor(Date.parse('2027-02-15T10:00:37.123Z')), '2027-02-15T10:00:37.123Z');
});
test('minute input conversion validates IST round-trip and money handles zero and null', () => {
  assert.equal(inputToIso('2027-02-15T10:00'), '2027-02-15T04:30:00.000Z');
  assert.throws(() => inputToIso('2027-02-30T10:00'));
  assert.throws(() => inputToIso('2027-02-15T10:00:00'));
  assert.equal(money(0), '₹0');
  assert.equal(money(null), '—');
});
