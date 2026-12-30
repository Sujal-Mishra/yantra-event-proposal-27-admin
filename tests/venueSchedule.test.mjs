import test from 'node:test';
import assert from 'node:assert/strict';
import {timelineRows,focusedHours,clock,dateShift,spansDays,venueLabel,venueKey} from '../src/lib/venueSchedule.ts';
const date='2027-02-15';
const base={event_title:'Fixture',cc_name:'Test',type:'workshop',preferred_venue:'SJT 101',expected_capacity:50,movable:true};
const at=time=>date+'T'+time+':00+05:30';
const booking=(id,start,end,venue='SJT 101')=>({...base,id,preferred_venue:venue,start_at:at(start),end_at:at(end)});
test('normalizes venue names, separates overlapping bookings and permits adjacent intervals',()=>{
 const rows=timelineRows(date,[booking('a','09:00','12:00'),booking('b','11:00','13:00','  sjt   101 '),booking('c','13:00','14:00')],['SJT 101','Anna Auditorium']);
 assert.equal(rows.length,2);const row=rows.find(r=>r.key==='sjt 101');
 assert.equal(row.lanes,2);
 assert.deepEqual(row.bookings.map(b=>[b.id,b.clash]),[['a',true],['b',true],['c',false]]);
 assert.equal(row.bookings[0].start,540);
 assert.equal(row.bookings[0].movable,true);
 assert.equal(rows.find(r=>r.key==='anna auditorium').bookings.length,0);
});
test('clips overnight and excludes out-of-day and invalid events',()=>{
 const rows=timelineRows(date,[{...base,id:'overnight',start_at:'2027-02-14T23:00:00+05:30',end_at:at('04:00')},booking('invalid','12:00','10:00'),{...base,id:'next',start_at:'2027-02-16T00:00:00+05:30',end_at:'2027-02-16T01:00:00+05:30'}],[]);
 assert.equal(rows[0].bookings.length,1);
 assert.equal(rows[0].bookings[0].start,0);assert.equal(rows[0].bookings[0].end,240);
 assert.deepEqual(focusedHours(rows),{from:0,to:1200});
 assert.equal(clock(1440),'24:00');
 assert.equal(dateShift('2027-02-28',1),'2027-03-01');
});
test('date shifting and day-span checks are safe and use IST dates',()=>{
 assert.equal(dateShift('2027-13-01',6),'');
 assert.equal(dateShift('not-a-date',1),'');
 assert.equal(dateShift('9999-12-31',1),'');
 assert.equal(spansDays(booking('same','00:00','02:00')),false);
 assert.equal(spansDays({...booking('overnight','23:00','23:59'),end_at:'2027-02-16T01:00:00+05:30'}),true);
 assert.equal(venueLabel('  '),'Unassigned venue');
 assert.equal(venueLabel('  SJT   101 '),'SJT 101');
 assert.equal(venueKey('  SJT   101 '),'sjt 101');
});
