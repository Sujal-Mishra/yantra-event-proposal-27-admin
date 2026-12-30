import type { EventType } from './contracts';
import { isIsoDate } from './time';

export interface ScheduleBooking {
  id:string;event_title:string;cc_name:string;type:EventType;
  preferred_venue:string;start_at:string;end_at:string;expected_capacity:number;movable?:boolean;
}
export interface ScheduleInventory {id:string;name:string;building:string;capacity:number;active:boolean;availability:{start_at:string;end_at:string}[]}
export interface ScheduleDay { date:string;events:ScheduleBooking[];venues:string[];inventory:ScheduleInventory[] }
export const MINUTES=1440;
export function dayStart(date:string){return Date.parse(date+'T00:00:00+05:30')}
export function dateShift(date:string,days:number){
  if(!isIsoDate(date)||!Number.isFinite(days)||!Number.isInteger(days))return '';
  const value=new Date(Date.parse(date+'T00:00:00Z')+days*86400000);
  if(Number.isNaN(value.valueOf()))return '';
  const result=value.toISOString().slice(0,10);
  return isIsoDate(result)?result:'';
}
export function venueKey(name:string){return name.trim().replace(/\s+/gu,' ').toLowerCase()||'unassigned'}
export function spansDays(booking:Pick<ScheduleBooking,'start_at'|'end_at'>){
  const start=new Date(booking.start_at),end=new Date(booking.end_at);
  if(Number.isNaN(start.valueOf())||Number.isNaN(end.valueOf()))return false;
  return dayStart(istDateOf(start))!==dayStart(istDateOf(end));
}
function istDateOf(date:Date){
  const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).map(x=>[x.type,x.value]));
  return p.year+'-'+p.month+'-'+p.day;
}
export function venueLabel(name:string){return name.trim().replace(/\s+/g,' ')||'Unassigned venue'}
export function clock(minutes:number){return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(Math.floor(minutes%60)).padStart(2,'0')}
export function windowMinutes(date:string,booking:ScheduleBooking){
  const start=dayStart(date);
  return {start:(Date.parse(booking.start_at)-start)/60000,end:(Date.parse(booking.end_at)-start)/60000};
}
export interface PositionedBooking extends ScheduleBooking {start:number;end:number;lane:number;clash:boolean}
export interface VenueRow {key:string;name:string;bookings:PositionedBooking[];lanes:number}
export function timelineRows(date:string,bookings:ScheduleBooking[],venues:string[]):VenueRow[]{
  const map=new Map<string,VenueRow>();
  for(const venue of venues)map.set(venueKey(venue),{key:venueKey(venue),name:venueLabel(venue),bookings:[],lanes:1});
  for(const booking of bookings){
    const {start,end}=windowMinutes(date,booking);
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end<=0||start>=MINUTES)continue;
    const key=venueKey(booking.preferred_venue);
    let row=map.get(key);
    if(!row){row={key,name:venueLabel(booking.preferred_venue),bookings:[],lanes:1};map.set(key,row)}
    row.bookings.push({...booking,start:Math.max(0,start),end:Math.min(MINUTES,end),lane:0,clash:false});
  }
  for(const row of map.values()){
    const laneEnds:number[]=[];
    row.bookings.sort((a,b)=>a.start-b.start||a.end-b.end||a.id.localeCompare(b.id));
    // Half-open intervals: adjacent bookings can share a lane. A conflict is
    // retained even when later UI filters hide the other booking.
    let active:PositionedBooking[]=[];
    for(const item of row.bookings){
      active=active.filter(previous=>previous.end>item.start);
      if(active.length){item.clash=true;for(const previous of active)previous.clash=true}
      active.push(item);
      let lane=laneEnds.findIndex(end=>end<=item.start);
      if(lane<0)lane=laneEnds.length;
      laneEnds[lane]=item.end;item.lane=lane;
    }
    row.lanes=Math.max(1,laneEnds.length);
  }
  return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name,'en-IN',{numeric:true}));
}
export function focusedHours(rows:VenueRow[]){
  const events=rows.flatMap(row=>row.bookings);
  if(!events.length)return {from:480,to:1200};
  const min=Math.min(...events.map(e=>e.start)),max=Math.max(...events.map(e=>e.end));
  const from=Math.min(480,Math.floor(min/60)*60),to=Math.max(1200,Math.ceil(max/60)*60);
  return {from:Math.max(0,from),to:Math.min(MINUTES,to)};
}
