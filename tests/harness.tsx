'use client';
// Development-only synthetic preview. Not imported by the production entry.
import {App} from '../src/components/App';
import {createApi} from '../src/lib/api';
import type {AccessEvent,AccessGrant,AdminProposal,Audit,AuthPort,EventType,Proposal,Status} from '../src/lib/contracts';
import type {VenueRecord,VenueWindowInput} from '../src/lib/venueRegistry';
const search=new URLSearchParams(window.location.search);
let active=search.get('session')!=='none';
const permitted=search.get('role')!=='denied';
const superAdmin=search.get('role')==='super';
const grants:AccessGrant[]=[];const accessHistory:AccessEvent[]=[];
const venueRecords=new Map<string,VenueRecord>();
const venueWindows=new Map<string,VenueRecord['availability']>();
const seededVenues=new Set<string>();
const venueKey=(id:string,date:string)=>id+':'+date;
const normalizeVenue=(name:string)=>name.trim().replace(/\s+/gu,' ').toLowerCase();
const UUID=/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
const isoDate=(value:string)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const [y,m,d]=value.split('-').map(Number);const date=new Date(Date.UTC(y,m-1,d));return date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d};
const isoDateTime=(value:string)=>!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)||Number.isNaN(Date.parse(value))?false:/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value);
const istDate=(value:string|number|Date)=>{const d=new Date(value);if(Number.isNaN(d.valueOf()))return '';const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day};
const dayStart=(date:string)=>Date.parse(date+'T00:00:00+05:30');
const dayEnd=(date:string)=>dayStart(date)+86400000;
const shiftDate=(date:string,days:number)=>{if(!isoDate(date))return '';const d=new Date(Date.parse(date+'T00:00:00Z')+days*86400000);const value=d.toISOString().slice(0,10);return isoDate(value)?value:''};
const identity={name:'Demo Organizer',email:'organizer@example.invalid'};
const auth:AuthPort={session:async()=>active?identity:null,signIn:async()=>{active=true;return false},signOut:async()=>{active=false},token:async()=>{if(!active)throw new Error('No fixture session');return 'synthetic-token'}};
const titles=['Neural Buildathon','Robotics Arena','Signal & Circuit','Design Systems Lab','Cloud Quest','The Algorithm Sprint','Data Stories','Build for Good','Mars Mission Lab','Secure by Design','Open Source Evening','Product Design Studio','Hardware Hack','Code Relay','Future of AI','Systems Thinking','Web Performance Lab','Logic & Language'];
const clubs=['Robotics & Systems','Digital Design Society','Computing Forum','Data Lab','Cyber Guild','Innovation Circle'];
const types:EventType[]=['hackathon','tech_competition','workshop','tech_talk'];
const states:Status[]=['pending','approved','under_consideration','approved','approved','pending','rejected','approved','approved','pending','approved','under_consideration','pending','approved','pending','rejected','approved','pending'];
const baseDay=istDate(Date.now()+30*86400000);
const iso=(day:number,hour:number)=>new Date(dayStart(baseDay)+(day-15)*86400000+hour*3600000).toISOString();
const rows:Proposal[]=titles.map((title,index)=>{
 const type=types[index%types.length],day=index<2?15:15+Math.floor(index/3),start=index<2?10:9+index%6;
 const status=states[index%states.length];
 return {id:`10000000-0000-4000-8000-${String(index+1).padStart(12,'0')}`,created_at:'2026-12-22T12:00:00.000Z',updated_at:'2026-12-22T12:00:00.000Z',submitted_by_user_id:'synthetic-user',submitted_by_email:`coordinator${index+1}@example.invalid`,
 status,admin_note:status==='rejected'?'Please revise the proposed logistics.':null,featured_rank:index===1?1:null,logo_url:null,
 cc_name:clubs[index%clubs.length],collaborating_cc:index%4===0?'Innovation Circle':null,type,event_title:title,description:`A synthetic example of a ${type.replaceAll('_',' ')} designed to exercise the review process. Participants work together on practical solutions, share findings and present the result to reviewers.`,
 event_category:'Technical',event_subcategory:index%3===0?'Competition':'Workshop',chief_guest_judge_details:index%5===0?'Fixture Guest Judge':null,event_format:'team',registration_type:'free',registration_fee:index%4===0?100:null,gst_percent:index%4===0?18:null,fee_calculation_method:index%4===0?'per_team':null,min_team_members:2,max_team_members:4,previously_organized:false,
 expected_capacity:60+(index%6)*40,preferred_venue:index<2?'SJT 101':`Hall ${2+index%8}`,start_at:iso(day,start),end_at:iso(day,start+3),duration_minutes:180,is_overnight:false,expected_sponsorship:index%3*5000,expected_prize_money:type==='hackathon'?10000:null,poc_name:'Sample Coordinator',poc_registration_number:'DEMO0000',poc_contact:'0000000000',eligibility_first_year:true,eligibility_second_year:true,eligibility_third_year:index%2===0,eligibility_fourth_year:false,
 event_open_for:'both',tagline:index%2===0?'Build, learn and present':null,requester_whatsapp:'9000000000',
 details:type==='tech_talk'?{speaker_name:'Sample Speaker'}:type==='workshop'?{workshop_outcome:'Learn a practical technique',workshop_type:'Hands-on'}:{competition_structure:'Two rounds',competition_rules:'Submit a working project',judgement_criteria:'Innovation and usability',faqs:'Bring a laptop'}};
});
const quickMoves=new Map<string,string>();
let staleDecisionOnce=search.get('staleDecision')==='1';
const quickHall={venue_id:'20000000-0000-4000-8000-000000000090',venue_name:'Fixture Same-time Hall',building:'Fixture alternative building',capacity:300,equipment:['Projector','Sound system']};
function scheduledFixture(){
  const byId=new Map(rows.map(row=>[row.id,row]));
  const timelineIds=[rows[1].id,rows[4].id,rows[7].id,rows[10].id,rows[13].id,rows[16].id,rows[8].id,rows[3].id];
  const overrides:Record<string,{preferred_venue:string;start_at:string;end_at:string}>={};
  overrides[rows[4].id]={preferred_venue:'SJT 101',start_at:iso(15,11),end_at:iso(15,14)};
  overrides[rows[7].id]={preferred_venue:'SJT 101',start_at:iso(15,14),end_at:iso(15,16)};
  overrides[rows[10].id]={preferred_venue:'Anna Auditorium',start_at:iso(15,10),end_at:iso(15,13)};
  overrides[rows[13].id]={preferred_venue:'Anna Auditorium',start_at:iso(15,15),end_at:iso(15,18)};
  overrides[rows[16].id]={preferred_venue:'Demo Hall 12',start_at:iso(15,8),end_at:iso(15,11)};
  overrides[rows[8].id]={preferred_venue:'Demo Hall 12',start_at:iso(15,12),end_at:iso(15,17)};
  overrides[rows[3].id]={preferred_venue:'PRP 203',start_at:iso(15,9),end_at:iso(15,15)};
  const approved=rows.filter(row=>row.status==='approved');
  const chosen=search.get('timeline')==='demo'?timelineIds.map(id=>byId.get(id)!):approved;
  return chosen.map(row=>({...row,...(search.get('timeline')==='demo'?overrides[row.id]:{}),preferred_venue:quickMoves.get(row.id)??(search.get('timeline')==='demo'?overrides[row.id]?.preferred_venue:undefined)??row.preferred_venue}));
}
function seedVenue(name:string,building:string,capacity:number,equipment:string[],id?:string,active=true){
  const venueId=id??`20000000-0000-4000-8000-${String(venueRecords.size+1).padStart(12,'0')}`;
  const timestamp='2026-12-24T00:00:00.000Z';
  const record:VenueRecord={id:venueId,name,building,capacity,equipment,active,created_at:timestamp,updated_at:timestamp,availability:[]};
  venueRecords.set(venueId,record);seededVenues.add(venueId);return record;
}
if(search.get('venueDirectory')==='demo'){
  for(let i=1;i<=6;i++)seedVenue('Fixture Directory Room '+i,'Fixture building',100+i*10,['Projector'],'20000000-0000-4000-8000-'+String(i).padStart(12,'0'));
}else if(search.get('registry')!=='none'){
  const names=new Set<string>();
  if(search.get('timeline')==='demo'){
    for(const row of scheduledFixture())names.add(row.preferred_venue);
  }else{
    for(const row of rows)names.add(row.preferred_venue);
    names.add('Demo Hall 12');names.add('Fixture Alternative Hall');
  }
  if(search.get('quickVenue')==='1')names.add(quickHall.venue_name);
  for(const name of names)seedVenue(name,'Fixture building',500,['Projector','Sound system']);
  if(search.get('archived')==='1')seedVenue('Fixture Archived Hall','Archive building',80,[],undefined,false);
}
if(search.get('quickVenue')==='1'){
 const hall=venueRecords.get(quickHall.venue_id)??seedVenue(quickHall.venue_name,quickHall.building,quickHall.capacity,quickHall.equipment,quickHall.venue_id);
 hall.equipment=quickHall.equipment;hall.capacity=quickHall.capacity;hall.active=true;
 venueWindows.set(venueKey(hall.id,baseDay),[{id:'20000000-0000-4000-8000-000000000091',start_at:iso(15,8),end_at:iso(15,20)}]);
}
function getWindows(venueId:string,date:string):VenueRecord['availability']{
  const explicit=venueWindows.get(venueKey(venueId,date));if(explicit)return explicit;
  if(seededVenues.has(venueId)&&isoDate(date))return [{id:'seeded-'+venueId+'-'+date,start_at:date+'T00:00:00+05:30',end_at:shiftDate(date,1)+'T00:00:00+05:30'}];
  return [];
}
function venueByName(name:string){const key=normalizeVenue(name);return [...venueRecords.values()].find(venue=>normalizeVenue(venue.name)===key)}
function windowsForRange(name:string,start:string|number,end:string|number){
  const venue=venueByName(name);if(!venue)return [];
  const startMs=new Date(start).valueOf(),endMs=new Date(end).valueOf();
  if(!Number.isFinite(startMs)||!Number.isFinite(endMs)||endMs<=startMs)return [];
  let date=istDate(startMs);const last=istDate(endMs);let guard=0;
  const windows:VenueRecord['availability']=[];
  while(date&&last&&date<=last&&guard++<14){windows.push(...getWindows(venue.id,date));date=shiftDate(date,1);}
  return windows.sort((a,b)=>Date.parse(a.start_at)-Date.parse(b.start_at));
}
function covers(windows:VenueRecord['availability'],start:string|number,end:string|number){
  const startMs=new Date(start).valueOf(),endMs=new Date(end).valueOf();
  if(!(endMs>startMs))return false;
  let cursor=startMs;
  for(const window of windows){
    const from=new Date(window.start_at).valueOf(),to=new Date(window.end_at).valueOf();
    if(to<=cursor)continue;
    if(from>cursor)return false;
    cursor=to;
    if(cursor>=endMs)return true;
  }
  return false;
}
const audits:Record<string,Audit[]>={};
audits[rows[0].id]=[
  {id:'30000000-0000-4000-8000-000000000001',proposal_id:rows[0].id,actor_email:identity.email,action:'created',from_value:{},to_value:{event_title:rows[0].event_title,status:'pending'},created_at:'2026-12-22T12:00:00.000Z'},
  {id:'30000000-0000-4000-8000-000000000002',proposal_id:rows[0].id,actor_email:identity.email,action:'document_changed',from_value:{status:'pending'},to_value:{kind:'budget',file_name:'sample-budget.pdf',sha256:'a'.repeat(64),status:'pending'},created_at:'2026-12-22T12:05:00.000Z'},
];
const success=(data:unknown,status=200)=>{const response=Response.json({success:true,data},{status});response.headers.set('Cache-Control','private, no-store');return response};
const failure=(status:number,code:string,message:string,data?:unknown)=>Response.json({success:false,code,message,...(data!==undefined?{data}:{})},{status});
const fieldFailure=(field:string,message:string)=>failure(400,'VALIDATION_ERROR','Validation failed',{[field]:[message]});
const audit=(id:string,action:Audit['action'],from_value:unknown,to_value:unknown)=>{(audits[id]??=[]).push({id:crypto.randomUUID(),proposal_id:id,actor_email:identity.email,action,from_value,to_value,created_at:new Date().toISOString()})};
function strictQuery(url:URL,allowed:string[]){for(const key of url.searchParams.keys())if(!allowed.includes(key))return fieldFailure('_form','Unrecognized key: '+key);return null}
function readBody(init?:RequestInit){if(!init?.body)return {};if(typeof init.body!=='string')return {};try{return JSON.parse(init.body) as Record<string,unknown>}catch{return {}}}
function validateBookingAssignment(row:Proposal,venueName:string,startAt:string,endAt:string,capacity:number,force:boolean,excludeId=row.id):{error:Response}|{venue:VenueRecord}{
  const venue=venueByName(venueName);
  if(!venue)return {error:failure(409,'VENUE_NOT_REGISTERED','Register this venue or choose a registered venue before saving.')};
  if(!venue.active)return {error:failure(409,'VENUE_INACTIVE','This venue is archived and cannot accept new assignments.')};
  if(venue.capacity<capacity)return {error:failure(409,'VENUE_CAPACITY','Expected participants exceed the venue capacity.',{capacity:venue.capacity,expected_capacity:capacity})};
  if(!covers(windowsForRange(venue.name,startAt,endAt),startAt,endAt))return {error:failure(409,'VENUE_UNAVAILABLE','This event is not fully covered by the venue’s configured availability.')};
  const start=Date.parse(startAt),end=Date.parse(endAt);
  const clashes=scheduledFixture().filter(other=>other.id!==excludeId&&other.status==='approved'&&normalizeVenue(other.preferred_venue)===normalizeVenue(venue.name)&&Date.parse(other.start_at)<end&&Date.parse(other.end_at)>start);
  if(clashes.length&&!force)return {error:failure(409,'VENUE_CLASH','Venue and time clash',{clashes:clashes.map(other=>({id:other.id,event_title:other.event_title,start_at:other.start_at,end_at:other.end_at}))})};
  return {venue};
}
const fixtureFetch:typeof fetch=async(input,init)=>{
 const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url,window.location.origin),p=url.pathname;
 if(url.origin!==window.location.origin||!p.startsWith('/api/v1/'))return failure(404,'NOT_FOUND','Synthetic fixture request only');
 const token=new Headers(init?.headers).get('Authorization');
 if(init?.signal?.aborted)throw new DOMException('Aborted','AbortError');
 if(!active||token!=='Bearer synthetic-token'){
   if(active&&token!=='Bearer synthetic-token')return failure(401,'UNAUTHORIZED','Session token expired');
   return failure(401,'UNAUTHORIZED','Fixture login required');
 }
 if(p==='/api/v1/admin/status')return success({isAdmin:permitted,isSuperAdmin:superAdmin});
 if(!permitted)return failure(403,'FORBIDDEN','Admin only');
 if(p==='/api/v1/admin/access'){
   if(!superAdmin)return failure(403,'FORBIDDEN','Super Admin only');
   if(init?.method==='PUT'){
     const body=readBody(init);
     const unknown=Object.keys(body).filter(key=>!['email','active'].includes(key));if(unknown.length)return fieldFailure('_form','Unrecognized key: '+unknown[0]);
     const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';const nextActive=body.active;
     if(!email||!email.endsWith('@vit.ac.in')&&!email.endsWith('@vitstudent.ac.in'))return fieldFailure('email','Use a VIT institutional email address');
     if(typeof nextActive!=='boolean')return fieldFailure('active','Expected boolean');
     if(email===identity.email)return failure(409,'PROTECTED_ADMIN','Super Admin access is protected');
     const existing=grants.find(g=>g.email===email);
     if((existing?.active??false)===nextActive)return success({email,active:nextActive});
     const updated={email,active:nextActive,updated_at:new Date().toISOString(),updated_by:identity.email};
     const i=grants.findIndex(g=>g.email===email);if(i>=0)grants[i]=updated;else grants.push(updated);
     accessHistory.unshift({id:crypto.randomUUID(),actor_email:identity.email,target_email:email,action:nextActive?'granted':'revoked',created_at:updated.updated_at});
     return success(updated);
   }
   return success({superAdmins:[identity.email],grants,history:accessHistory});
 }
 if(p==='/api/v1/admin/analytics'&&search.get('analytics')==='demo'){
   const strict=strictQuery(url,['from','to']);if(strict)return strict;
   if(search.get('analyticsError')==='form')return fieldFailure('_form','Unrecognized analytics query');
   if(search.get('analyticsError')==='busy')return failure(503,'DATABASE_BUSY','Database transaction timed out. Please retry.');
   const rawFrom=url.searchParams.get('from'),rawTo=url.searchParams.get('to');
   if((rawFrom&&!rawTo)||(!rawFrom&&rawTo))return fieldFailure(rawFrom?'to':'from','Provide both from and to dates.');
   if(rawFrom&&rawTo){
     if(!isoDate(rawFrom)||!isoDate(rawTo))return failure(400,'VALIDATION_ERROR','Validation failed');
     if(rawFrom>rawTo||(Date.parse(rawTo+'T00:00:00Z')-Date.parse(rawFrom+'T00:00:00Z'))/86400000+1>31)return fieldFailure('to','Choose an inclusive date range of 1–31 days.');
   }
   const from=rawFrom||baseDay,to=rawTo||istDate(dayStart(baseDay)+6*86400000);
   const days=(Date.parse(to+'T00:00:00Z')-Date.parse(from+'T00:00:00Z'))/86400000+1;
   const includes=from<=baseDay&&to>=baseDay;
   const counts=(approved=0,pending=0)=>({pending,under_consideration:0,approved,rejected:0});
   const group=(label:string,total:number,approved:number,expected_attendance:number)=>({label,total,statuses:counts(approved,total-approved),expected_attendance});
   return success({
    range:{from,to,days,time_zone:'Asia/Kolkata'},summary:{total_proposals:includes?3:0,statuses:includes?counts(2,1):counts(),expected_attendance:includes?180:0,
     registered_venues:2,configured_venues:includes?1:0,venues_without_configured_hours_with_bookings:includes?1:0,
     available_minutes:includes?480:0,utilized_minutes:includes?240:0,outside_availability_minutes:includes?60:0,utilization_percent:includes?50:null},
    by_club:includes?[group('Fixture Computing Club',2,1,100),group('Fixture Robotics Club',1,1,80)]:[],
    by_category:includes?[group('Technical',2,2,180),group('Uncategorized',1,0,0)]:[],
    by_type:includes?[group('hackathon',2,1,100),group('workshop',1,1,80)]:[],
    by_day:Array.from({length:days},(_,i)=>{const date=new Date(Date.parse(from+'T00:00:00Z')+i*86400000).toISOString().slice(0,10);return {date,total:date===baseDay?3:0,statuses:date===baseDay?counts(2,1):counts(),expected_attendance:date===baseDay?180:0}}),
    venues:[
     {venue_id:'20000000-0000-4000-8000-000000000181',name:'Fixture Analytics Hall',building:'Fixture building',capacity:200,registered:true,active:true,approved_bookings:includes?1:0,expected_attendance:includes?100:0,available_minutes:includes?480:0,booked_minutes:includes?240:0,utilized_minutes:includes?240:0,outside_availability_minutes:0,overlap_excess_minutes:0,utilization_percent:includes?50:null},
     {venue_id:'20000000-0000-4000-8000-000000000182',name:'Fixture Closed Analytics Hall',building:'Fixture building',capacity:100,registered:true,active:true,approved_bookings:includes?1:0,expected_attendance:includes?80:0,available_minutes:0,booked_minutes:includes?60:0,utilized_minutes:0,outside_availability_minutes:includes?60:0,overlap_excess_minutes:0,utilization_percent:null},
     {venue_id:'20000000-0000-4000-8000-000000000183',name:'Fixture Archived Analytics Hall',building:'Fixture building',capacity:120,registered:true,active:false,approved_bookings:0,expected_attendance:0,available_minutes:0,booked_minutes:0,utilized_minutes:0,outside_availability_minutes:0,overlap_excess_minutes:0,utilization_percent:null},
     {venue_id:null,name:'Legacy Fixture Annex',building:null,capacity:null,registered:false,active:null,approved_bookings:0,expected_attendance:0,available_minutes:0,booked_minutes:0,utilized_minutes:0,outside_availability_minutes:0,overlap_excess_minutes:0,utilization_percent:null}
    ]
   });
 }
 if(p==='/api/v1/admin/venues'){
   const strict=strictQuery(url,['date']);if(strict)return strict;
   const date=url.searchParams.get('date')||baseDay;if(!isoDate(date))return fieldFailure('date','Invalid date');
   return success({date,venues:[...venueRecords.values()].map(v=>({...v,availability:getWindows(v.id,date).map(({id,start_at,end_at})=>({id,start_at,end_at}))}))});
 }
 const registryMatch=p.match(/^\/api\/v1\/admin\/venues\/([^/]+)(?:\/(availability))?$/);
 if(registryMatch&&init?.method==='PUT'){
  const id=registryMatch[1];if(!UUID.test(id))return fieldFailure('_form','Invalid UUID');
  const previous=venueRecords.get(id),body=readBody(init);
  if(!previous&&body.expected_updated_at)return failure(404,'VENUE_NOT_FOUND','Venue not found');
  if(previous&&previous.updated_at!==body.expected_updated_at)return failure(409,'VENUE_VERSION_CONFLICT','This venue has changed. Refresh and try again.');
  const updated_at=new Date(Math.max(Date.now(),Date.parse(previous?.updated_at??'1970-01-01T00:00:00Z')+1)).toISOString();
  if(registryMatch[2]){
   if(!previous)return failure(404,'VENUE_NOT_FOUND','Venue not found');
   const unknown=Object.keys(body).filter(key=>!['date','windows','expected_updated_at'].includes(key));if(unknown.length)return fieldFailure('_form','Unrecognized key: '+unknown[0]);
   const date=typeof body.date==='string'?body.date:'';if(!isoDate(date))return fieldFailure('date','Invalid date');
   const windows=Array.isArray(body.windows)?body.windows as VenueWindowInput[]:[];
   if(windows.length>48)return fieldFailure('windows','At most 48 windows');
   const parsed=windows.map(window=>{const start=Date.parse(String(window.start_at)),end=Date.parse(String(window.end_at));return {start,end,...window}});
   const startBound=dayStart(date),endBound=dayEnd(date);
   for(const window of parsed)if(!Number.isFinite(window.start)||!Number.isFinite(window.end)||window.end<=window.start||window.start<startBound||window.end>endBound)return fieldFailure('windows','Each interval must be positive and contained within the selected IST date.');
   const sorted=[...parsed].sort((a,b)=>a.start-b.start);
   for(let i=1;i<sorted.length;i++)if(sorted[i-1].end>sorted[i].start)return fieldFailure('windows','Availability intervals must not overlap.');
   const blockingBookings=rows.filter(row=>row.status==='approved'&&normalizeVenue(row.preferred_venue)===normalizeVenue(previous.name)&&Date.parse(row.start_at)<endBound&&Date.parse(row.end_at)>startBound)
     .filter(row=>!covers(windows.map(window=>({...window,start_at:window.start_at,end_at:window.end_at,id:'x'})),Math.max(Date.parse(row.start_at),startBound),Math.min(Date.parse(row.end_at),endBound)));
   if(blockingBookings.length)return failure(409,'VENUE_HAS_BOOKINGS','Availability must cover approved bookings on this date.',{bookings:blockingBookings.map(({id,event_title,preferred_venue,expected_capacity,start_at,end_at})=>({id,event_title,preferred_venue,expected_capacity,start_at,end_at}))});
   for(const [key,existing] of venueWindows){
     if(!key.startsWith(id+':')||key===venueKey(id,date))continue;
     if(existing.some(window=>Date.parse(window.start_at)<endBound&&Date.parse(window.end_at)>startBound))return failure(409,'VENUE_AVAILABILITY_CONFLICT','Existing availability spans the date boundary.');
   }
   const saved=windows.map(w=>({...w,id:crypto.randomUUID()}));
   venueWindows.set(venueKey(id,date),saved);const updated={...previous,updated_at};venueRecords.set(id,updated);
   return success({...updated,availability:saved});
  }
  const allowed=['name','building','capacity','equipment','active','expected_updated_at'];const unknown=Object.keys(body).filter(key=>!allowed.includes(key));if(unknown.length)return fieldFailure('_form','Unrecognized key: '+unknown[0]);
  const name=typeof body.name==='string'?body.name.trim().replace(/\s+/gu,' '):'';const building=typeof body.building==='string'?body.building.trim().replace(/\s+/gu,' '):'';
  const capacity=Number(body.capacity),equipment=Array.isArray(body.equipment)?body.equipment.map(String):[],venueActive=body.active===true;
  if(!name||!building||!Number.isInteger(capacity)||capacity<1||capacity>2147483647)return failure(400,'VALIDATION_ERROR','Validation failed');
  if(equipment.length>50||equipment.some(item=>item.length>120))return fieldFailure('equipment','Equipment limits exceeded');
  const collision=[...venueRecords.values()].find(venue=>venue.id!==id&&normalizeVenue(venue.name)===normalizeVenue(name));if(collision)return failure(409,'VENUE_NAME_EXISTS','A venue with this name already exists.');
  if(previous&&normalizeVenue(previous.name)!==normalizeVenue(name)){
    const referenced=rows.some(row=>normalizeVenue(row.preferred_venue)===normalizeVenue(previous.name));
    if(referenced)return failure(409,'VENUE_REFERENCED','This venue name is used by proposals. Keep the name or create a new venue.');
  }
  if(previous){
    const names=new Set([normalizeVenue(name),normalizeVenue(previous.name)]);
    const bookings=rows.filter(row=>row.status==='approved'&&names.has(normalizeVenue(row.preferred_venue))&&Date.parse(row.end_at)>Date.now()&&(!venueActive||row.expected_capacity>capacity));
    if(bookings.length)return failure(409,'VENUE_HAS_BOOKINGS','This change would invalidate approved bookings.',{bookings:bookings.map(({id,event_title,preferred_venue,expected_capacity,start_at,end_at})=>({id,event_title,preferred_venue,expected_capacity,start_at,end_at}))});
  }
  const saved={id,name,building,capacity,equipment,active:venueActive,created_at:previous?.created_at||updated_at,updated_at};venueRecords.set(id,{...saved,availability:[]});
  return success(saved);
 }
 const quickMatch=p.match(/^\/api\/v1\/admin\/proposal\/([^/]+)\/(venue-options|venue)$/);
 if(quickMatch&&search.get('quickVenue')==='1'){
  if(quickMatch[2]==='venue-options'){const strict=strictQuery(url,[]);if(strict)return strict}
  const booking=scheduledFixture().find(row=>row.id===decodeURIComponent(quickMatch[1]));
  if(!booking)return failure(404,'NOT_FOUND','Fixture booking not found');
  if(booking.status!=='approved')return failure(409,'BOOKING_NOT_APPROVED','Only approved events can be moved from the timeline.');
  const duration=Date.parse(booking.end_at)-Date.parse(booking.start_at);
  if(duration<=0||duration>7*86400000)return failure(409,'INVALID_PROPOSAL_DURATION','Use proposal logistics to review this event’s duration.');
  if(Date.parse(booking.start_at)<=Date.now())return failure(409,'BOOKING_ALREADY_STARTED','This event has already started. Review its logistics instead.');
  const snapshot={id:booking.id,event_title:booking.event_title,preferred_venue:booking.preferred_venue,start_at:booking.start_at,end_at:booking.end_at,expected_capacity:booking.expected_capacity};
  if(quickMatch[2]==='venue-options'){
    const hall=venueRecords.get(quickHall.venue_id);const same=normalizeVenue(snapshot.preferred_venue)===normalizeVenue(quickHall.venue_name);
    const blocked=scheduledFixture().some(other=>other.id!==snapshot.id&&other.status==='approved'&&normalizeVenue(other.preferred_venue)===normalizeVenue(quickHall.venue_name)&&Date.parse(other.start_at)<Date.parse(snapshot.end_at)&&Date.parse(other.end_at)>Date.parse(snapshot.start_at));
    const ok=hall&&hall.active&&hall.capacity>=snapshot.expected_capacity&&!same&&!blocked&&covers(windowsForRange(hall.name,snapshot.start_at,snapshot.end_at),snapshot.start_at,snapshot.end_at);
    return success({booking:snapshot,options:ok?[{venue_id:hall.id,venue_name:hall.name,building:hall.building,capacity:hall.capacity,equipment:hall.equipment,spare_capacity:hall.capacity-snapshot.expected_capacity}]:[]});
  }
  if(init?.method==='PUT'){
   const body=readBody(init);
   if(Object.keys(body).some(key=>!['venue_id','expected'].includes(key)))return fieldFailure('_form','Unrecognized key');
   const expected=body.expected as Record<string,unknown>|undefined;
   if(!expected||expected.preferred_venue!==snapshot.preferred_venue||Date.parse(String(expected.start_at))!==Date.parse(snapshot.start_at)||Date.parse(String(expected.end_at))!==Date.parse(snapshot.end_at)||expected.expected_capacity!==snapshot.expected_capacity)
     return failure(409,'BOOKING_STALE','Fixture booking changed.');
   if(body.venue_id!==quickHall.venue_id)return failure(404,'VENUE_NOT_FOUND','Venue not found');
   if(normalizeVenue(snapshot.preferred_venue)===normalizeVenue(quickHall.venue_name))return failure(409,'VENUE_UNCHANGED','Choose a different venue.');
   const assignment=validateBookingAssignment(rows.find(row=>row.id===snapshot.id)!,quickHall.venue_name,snapshot.start_at,snapshot.end_at,snapshot.expected_capacity,false);
   if('error' in assignment)return assignment.error;
   quickMoves.set(snapshot.id,quickHall.venue_name);const row=rows.find(item=>item.id===snapshot.id);if(row){const from=row.preferred_venue;row.preferred_venue=quickHall.venue_name;row.updated_at=new Date().toISOString();audit(row.id,'logistics_changed',{preferred_venue:from,start_at:row.start_at,end_at:row.end_at},{preferred_venue:row.preferred_venue,start_at:row.start_at,end_at:row.end_at,source:'venue_timeline'})}
   return success({...snapshot,preferred_venue:quickHall.venue_name});
  }
  return failure(405,'METHOD_NOT_ALLOWED','Method unsupported');
 }
 const suggestionMatch=p.match(/^\/api\/v1\/admin\/proposal\/([^/]+)\/suggestions$/);
 if(suggestionMatch&&init?.method==='GET'){
  const strict=strictQuery(url,['date','days','limit']);if(strict)return strict;
  const row=rows.find(x=>x.id===decodeURIComponent(suggestionMatch[1]));
  if(!row)return failure(404,'NOT_FOUND','Proposal not found');
  const duration=Date.parse(row.end_at)-Date.parse(row.start_at);
  if(duration<=0)return failure(409,'INVALID_PROPOSAL_DURATION','Correct the event start and end times first.');
  if(duration>7*86400000)return failure(409,'SCHEDULE_DURATION_TOO_LONG','Suggestions support events lasting up to seven days.');
  const date=url.searchParams.get('date')||baseDay,days=Number(url.searchParams.get('days')||1),limit=Number(url.searchParams.get('limit')||8);
  if(!isoDate(date))return fieldFailure('date','Invalid date');
  if(!Number.isInteger(days)||days<1||days>7)return fieldFailure('days','Expected 1–7');
  if(!Number.isInteger(limit)||limit<1||limit>20)return fieldFailure('limit','Expected 1–20');
  const start_at=new Date(date+'T14:00:00+05:30').toISOString();
  const suggestions=search.get('suggestionDate')===date?[{
   venue_id:'10000000-0000-4000-8000-000000009999',venue_name:'Fixture Alternative Hall',building:'Fixture Building',capacity:row.expected_capacity+20,equipment:['Projector','Sound system'],
   start_at,end_at:new Date(Date.parse(start_at)+duration).toISOString(),shift_minutes:(Date.parse(start_at)-Date.parse(row.start_at))/60000,
   reasons:['20 spare seats above expected attendance','Within registered availability, with no approved booking overlap']
  }].slice(0,limit):[];
  return success({date,days,duration_minutes:duration/60000,suggestions});
 }
 if(p==='/api/v1/admin/schedule'){
  const strict=strictQuery(url,['date']);if(strict)return strict;
  const date=url.searchParams.get('date')||baseDay;if(!isoDate(date))return fieldFailure('date','Invalid date');
  const from=dayStart(date),to=dayEnd(date),fixture=scheduledFixture();
  const events=fixture.filter(row=>Date.parse(row.start_at)<to&&Date.parse(row.end_at)>from).map(row=>({id:row.id,event_title:row.event_title,cc_name:row.cc_name,type:row.type,preferred_venue:row.preferred_venue,start_at:row.start_at,end_at:row.end_at,expected_capacity:row.expected_capacity,movable:!(search.get('lockedEvent')==='1'&&row.id===rows[1].id)&&Date.parse(row.start_at)>Date.now()&&Date.parse(row.end_at)-Date.parse(row.start_at)<=7*86400000}));
  const inventory=[...venueRecords.values()].filter(venue=>venue.active).sort((a,b)=>a.name.localeCompare(b.name)).map(({id,name,building,capacity,active})=>({id,name,building,capacity,active,availability:getWindows(id,date).map(({start_at,end_at})=>({start_at,end_at}))}));
  const venueNames=new Map<string,string>();for(const row of fixture)venueNames.set(normalizeVenue(row.preferred_venue),row.preferred_venue);for(const room of inventory)venueNames.set(normalizeVenue(room.name),room.name);
  return success({date,events,inventory,venues:[...venueNames.values()]});
 }
 if(p==='/api/v1/admin/options')return success([...new Set(rows.map(x=>x.cc_name))].sort());
 if(p==='/api/v1/admin/all-submissions'){
  const allowed=['page','limit','search','status','type','club','start_date','is_overnight','sortField','sortDirection'];const strict=strictQuery(url,allowed);if(strict)return strict;
  const q=url.searchParams;let data=[...rows];
  const page=Number(q.get('page')||1),limit=Number(q.get('limit')||10);
  if(!Number.isInteger(page)||page<1)return fieldFailure('page','Expected positive integer');
  if(!Number.isInteger(limit)||limit<1||limit>50)return fieldFailure('limit','Expected 1–50');
  const status=q.get('status');if(status&&!['pending','approved','rejected','under_consideration'].includes(status))return fieldFailure('status','Invalid status');
  const type=q.get('type');if(type&&!types.includes(type as EventType))return fieldFailure('type','Invalid event type');
  const overnight=q.get('is_overnight');if(overnight&&!['yes','no'].includes(overnight))return fieldFailure('is_overnight','Expected yes or no');
  const sortField=q.get('sortField')||'date',sortDirection=q.get('sortDirection')||'desc';
  if(!['date','capacity','name'].includes(sortField))return fieldFailure('sortField','Invalid sort field');
  if(!['asc','desc'].includes(sortDirection))return fieldFailure('sortDirection','Invalid sort direction');
  const searchText=(q.get('search')||'').trim().toLowerCase();
  if(searchText.length>200)return fieldFailure('search','At most 200 characters');
  if(status)data=data.filter(x=>x.status===status);if(type)data=data.filter(x=>x.type===type);
  if(q.get('club'))data=data.filter(x=>x.cc_name===q.get('club'));
  if(q.get('start_date')){const raw=q.get('start_date')!;if(!isoDate(raw)&&!isoDateTime(raw))return fieldFailure('start_date','Invalid date or timestamp');const bound=new Date(raw.length===10?raw+'T00:00:00+05:30':raw).toISOString();data=data.filter(x=>x.start_at>=bound)}
  if(overnight)data=data.filter(x=>x.is_overnight===(overnight==='yes'));
  const dir=sortDirection==='asc'?1:-1;
  if(searchText){
    const score=(row:Proposal)=>{
      const title=row.event_title.toLowerCase(),club=row.cc_name.toLowerCase();
      if(title===searchText)return 0;if(title.startsWith(searchText))return 1;if(title.includes(searchText))return 2;
      if(club===searchText)return 3;if(club.includes(searchText))return 4;
      const tokens=searchText.split(/\s+/).filter(Boolean);
      if(tokens.length&&tokens.every(token=>title.includes(token)||club.includes(token)))return 5;
      return Infinity;
    };
    data=data.map(row=>({row,score:score(row)})).filter(item=>Number.isFinite(item.score)).sort((a,b)=>a.score-b.score||a.row.id.localeCompare(b.row.id)).map(item=>item.row);
  }else{
    data.sort((a,b)=>dir*((sortField==='capacity'?a.expected_capacity-b.expected_capacity:sortField==='name'?a.event_title.localeCompare(b.event_title):a.start_at.localeCompare(b.start_at))||a.id.localeCompare(b.id)));
  }
  const total=data.length;const pageData=data.slice((page-1)*limit,page*limit).map((row):AdminProposal=>({...row,duration:{minutes:row.duration_minutes,is_overnight:row.is_overnight},poc:{name:row.poc_name,registration_number:row.poc_registration_number,contact:row.poc_contact},financials:{sponsorship:row.expected_sponsorship,prize_money:row.expected_prize_money}}));
  return success({pagination:{page,limit,total,totalPages:Math.ceil(total/limit)},data:pageData});
 }
 const documentMatch=p.match(/^\/api\/v1\/proposal\/([^/]+)\/documents(?:\/(budget|event_description))?$/);
 if(documentMatch){
  const row=rows.find(x=>x.id===decodeURIComponent(documentMatch[1]));
  if(!row)return failure(404,'NOT_FOUND','Proposal not found');
  if(!documentMatch[2])return success(row.id===rows[0].id?[{kind:'budget',file_name:'sample-budget.pdf',content_type:'application/pdf',updated_at:row.updated_at,url:'/api/v1/proposal/'+row.id+'/documents/budget'}]:[]);
  if(row.id!==rows[0].id||documentMatch[2]!=='budget')return failure(404,'NOT_FOUND','No fixture attachment');
  return new Response('%PDF-1.4 synthetic fixture',{headers:{'Content-Type':'application/pdf','Cache-Control':'private, no-store'}});
 }
 const match=p.match(/^\/api\/v1\/(admin\/)?proposal\/([^/]+)(?:\/([^/]+))?$/);
 if(!match)return failure(404,'NOT_FOUND','Unknown fixture endpoint');
 const id=decodeURIComponent(match[2]);if(!UUID.test(id))return fieldFailure('_form','Invalid UUID');
 const action=match[3],row=rows.find(x=>x.id===id);
 if(!row)return failure(404,'NOT_FOUND','Proposal not found');
 if(!action)return success(row);
 if(action==='logo')return failure(404,'NOT_FOUND','No logo');
 if(action==='history')return success(audits[id]||[]);
 if(init?.method!=='PUT')return failure(405,'METHOD_NOT_ALLOWED','Method unsupported');
 const body=readBody(init),from={...row};
 if(action==='featured'){
  if(Object.keys(body).some(key=>key!=='featured_rank'))return fieldFailure('_form','Unrecognized key');
  const rank=body.featured_rank;
  if(rank!==null&&(typeof rank!=='number'||!Number.isInteger(rank)||rank<0||rank>2147483647))return fieldFailure('featured_rank','Rank must be a nonnegative integer or null');
  row.featured_rank=rank as number|null;audit(id,'featured_changed',{featured_rank:from.featured_rank},{featured_rank:row.featured_rank});row.updated_at=new Date().toISOString();return success(row);
 }
 if(action==='status'||action==='logistics'){
  if(action==='logistics'){
   const allowed=['preferred_venue','start_at','end_at','force','expected'];if(Object.keys(body).some(key=>!allowed.includes(key)))return fieldFailure('_form','Unrecognized key');
   const expected=body.expected as Record<string,unknown>|undefined;
   if(expected&&(row.preferred_venue!==expected.preferred_venue||Date.parse(String(expected.start_at))!==Date.parse(row.start_at)||Date.parse(String(expected.end_at))!==Date.parse(row.end_at)||row.expected_capacity!==expected.expected_capacity))
     return failure(409,'BOOKING_STALE','The booking has changed. Refresh and try again.');
   const venue=typeof body.preferred_venue==='string'?body.preferred_venue.trim():'',startAt=body.start_at,endAt=body.end_at;
   if(!venue||venue.length>1000||typeof startAt!=='string'||typeof endAt!=='string'||!isoDateTime(startAt)||!isoDateTime(endAt)||Date.parse(endAt)-Date.parse(startAt)<60000)return fieldFailure('end_at','Provide valid venue and timestamps at least one minute apart');
   if(body.force!==undefined&&typeof body.force!=='boolean')return fieldFailure('force','Expected boolean');
   const result=validateBookingAssignment(row,venue,startAt,endAt,row.expected_capacity,body.force===true);
   if('error' in result)return result.error;
   const spannedDates=istDate(row.start_at)!==istDate(row.end_at),timingOvernight=istDate(startAt)!==istDate(endAt);
   row.preferred_venue=result.venue.name;row.start_at=startAt;row.end_at=endAt;const duration=Math.round((Date.parse(endAt)-Date.parse(startAt))/60000);row.duration_minutes=duration;row.is_overnight=timingOvernight===spannedDates?row.is_overnight:timingOvernight;
   audit(id,'logistics_changed',{preferred_venue:from.preferred_venue,start_at:from.start_at,end_at:from.end_at},{preferred_venue:row.preferred_venue,start_at:row.start_at,end_at:row.end_at,...(body.force===true?{force:true}:{})});
  }else{
   if(Object.keys(body).some(key=>!['status','admin_note','force','expected_updated_at'].includes(key)))return fieldFailure('_form','Unrecognized key');
   const status=body.status;if(typeof status!=='string'||!['pending','approved','rejected','under_consideration'].includes(status))return fieldFailure('status','Invalid status');
   const note=typeof body.admin_note==='string'?body.admin_note.trim():undefined;
   if(note&&note.length>4000)return fieldFailure('admin_note','At most 4000 characters');
   if(status==='rejected'&&!note)return fieldFailure('admin_note','Required for rejection');
   if(body.force!==undefined&&typeof body.force!=='boolean')return fieldFailure('force','Expected boolean');
   if(body.force===true&&status!=='approved')return fieldFailure('force','Only approval can override venue clashes');
   if(body.expected_updated_at!==undefined){
     if(typeof body.expected_updated_at!=='string'||!isoDateTime(body.expected_updated_at))return fieldFailure('expected_updated_at','Expected an ISO timestamp');
     if(staleDecisionOnce){staleDecisionOnce=false;row.updated_at=new Date(Date.now()+1000).toISOString();row.status='under_consideration';row.admin_note='Another reviewer updated this proposal.';}
     if(Date.parse(body.expected_updated_at)!==Date.parse(row.updated_at))return failure(409,'WRITE_CONFLICT','This proposal changed after you opened it. Reopen it and review the latest version.');
   }
   const nextNote=note||null;
   if(row.status===status&&row.admin_note===nextNote)return success(row);
   if(status==='approved'&&row.status!=='approved'){
     const result=validateBookingAssignment(row,row.preferred_venue,row.start_at,row.end_at,row.expected_capacity,body.force===true);
     if('error' in result)return result.error;
     row.preferred_venue=result.venue.name;
   }
   row.status=status as Status;row.admin_note=nextNote;audit(id,'status_changed',{status:from.status,admin_note:from.admin_note},{status:row.status,admin_note:row.admin_note,...(body.force===true?{force:true}:{})});
  }
  row.updated_at=new Date().toISOString();return success(row);
 }
 return failure(404,'NOT_FOUND','Unknown action');
};
const api=createApi(window.location.origin,auth,()=>window.dispatchEvent(new Event('yantra:session-lost')),fixtureFetch,()=>window.dispatchEvent(new Event('yantra:permission-lost')));
export function PreviewHarness(){return <App auth={auth} api={api} preview/>;}
