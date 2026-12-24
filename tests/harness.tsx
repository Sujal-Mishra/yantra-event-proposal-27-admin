// Development-only synthetic preview. Not imported by the production entry.
import {createRoot} from 'react-dom/client';
import {App} from '../src/App';
import {createApi} from '../src/api';
import type {AccessEvent,AccessGrant,AuthPort,Audit,EventType,Proposal,Status} from '../src/contracts';
import type {VenueRecord,VenueWindowInput,VenueInput} from '../src/venueRegistry';
import '../src/styles.css';
import '../src/faculty.css';
const search=new URLSearchParams(window.location.search);
let active=search.get('session')!=='none';
const permitted=search.get('role')!=='denied';
const superAdmin=search.get('role')==='super';
const grants:AccessGrant[]=[];const accessHistory:AccessEvent[]=[];
const venueRecords=new Map<string,VenueRecord>();
const venueWindows=new Map<string,VenueRecord['availability']>();
const venueKey=(id:string,date:string)=>id+':'+date;
if(search.get('venueDirectory')==='demo'){
 for(let i=1;i<=6;i++){
  const id='20000000-0000-4000-8000-'+String(i).padStart(12,'0');
  const timestamp='2026-12-24T00:00:00.000Z';
  venueRecords.set(id,{id,name:'Fixture Directory Room '+i,building:'Fixture building',capacity:100+i*10,equipment:['Projector'],active:true,created_at:timestamp,updated_at:timestamp,availability:[]});
 }
}


const identity={name:'Demo Organizer',email:'organizer@example.invalid'};
const auth:AuthPort={session:async()=>active?identity:null,signIn:async()=>{active=true},signOut:async()=>{active=false},token:async()=>{if(!active)throw new Error('No fixture session');return 'synthetic-token'}};
const titles=['Neural Buildathon','Robotics Arena','Signal & Circuit','Design Systems Lab','Cloud Quest','The Algorithm Sprint','Data Stories','Build for Good','Secure by Design','Mars Mission Lab','Open Source Evening','Product Design Studio','Hardware Hack','Code Relay','Future of AI','Systems Thinking','Web Performance Lab','Logic & Language'];
const clubs=['Robotics & Systems','Digital Design Society','Computing Forum','Data Lab','Cyber Guild','Innovation Circle'];
const types:EventType[]=['hackathon','tech_competition','workshop','tech_talk'];
const states:Status[]=['pending','approved','under_consideration','pending','approved','pending','rejected','approved','pending'];
const iso=(day:number,hour:number)=>new Date(`2027-02-${String(day).padStart(2,'0')}T${String(hour).padStart(2,'0')}:00:00+05:30`).toISOString();
const rows:Proposal[]=titles.map((title,index)=>{
 const type=types[index%types.length],day=index<2?15:15+Math.floor(index/3),start=index<2?10:9+index%6;
 return {id:`10000000-0000-4000-8000-${String(index+1).padStart(12,'0')}`,created_at:'2026-12-22T12:00:00.000Z',updated_at:'2026-12-22T12:00:00.000Z',submitted_by_user_id:'synthetic-user',submitted_by_email:`coordinator${index+1}@example.invalid`,
 status:states[index%states.length],admin_note:states[index%states.length]==='rejected'?'Please revise the proposed logistics.':null,featured_rank:index===1?1:null,logo_url:null,
 cc_name:clubs[index%clubs.length],collaborating_cc:index%4===0?'Innovation Circle':null,type,event_title:title,description:`A synthetic example of a ${type.replaceAll('_',' ')} designed to exercise the review process. Participants work together on practical solutions, share findings and present the result to reviewers.`,
 event_category:'Technical',event_format:'team',registration_type:'free',min_team_members:2,max_team_members:4,previously_organized:false,
 expected_capacity:60+(index%6)*40,preferred_venue:index<2?'SJT 101':`Hall ${2+index%8}`,start_at:iso(day,start),end_at:iso(day,start+3),duration_minutes:180,is_overnight:false,expected_sponsorship:index%3*5000,expected_prize_money:type==='hackathon'?10000:null,poc_name:'Sample Coordinator',poc_registration_number:'DEMO0000',poc_contact:'0000000000',eligibility_first_year:true,eligibility_second_year:true,eligibility_third_year:index%2===0,eligibility_fourth_year:false,
 details:type==='tech_talk'?{speaker_name:'Sample Speaker'}:type==='workshop'?{workshop_outcome:'Learn a practical technique',workshop_type:'Hands-on'}:{competition_structure:'Two rounds',competition_rules:'Submit a working project',judgement_criteria:'Innovation and usability',faqs:'Bring a laptop',team_size:'2–4 members'}};
});
const quickMoves=new Map<string,string>();
const quickHall={venue_id:'20000000-0000-4000-8000-000000000090',venue_name:'Fixture Same-time Hall',building:'Fixture alternative building',capacity:150,equipment:['Projector','Sound system']};
function scheduledFixture(){
  const approved=rows.filter(row=>row.status==='approved');
  const fixture=search.get('timeline')==='demo'?[
    {id:rows[1].id,event_title:'Robotics Arena',cc_name:'Digital Design Society',type:'tech_competition',preferred_venue:'SJT 101',start_at:iso(15,9),end_at:iso(15,12),expected_capacity:100},
    {id:rows[4].id,event_title:'Cloud Quest',cc_name:'Cyber Guild',type:'hackathon',preferred_venue:'SJT 101',start_at:iso(15,11),end_at:iso(15,14),expected_capacity:120},
    {id:rows[7].id,event_title:'Build for Good',cc_name:'Digital Design Society',type:'tech_talk',preferred_venue:'SJT 101',start_at:iso(15,14),end_at:iso(15,16),expected_capacity:80},
    {id:rows[10].id,event_title:'Open Source Evening',cc_name:'Cyber Guild',type:'workshop',preferred_venue:'Anna Auditorium',start_at:iso(15,10),end_at:iso(15,13),expected_capacity:230},
    {id:rows[13].id,event_title:'Code Relay',cc_name:'Digital Design Society',type:'tech_competition',preferred_venue:'Anna Auditorium',start_at:iso(15,15),end_at:iso(15,18),expected_capacity:180},
    {id:rows[16].id,event_title:'Web Performance Lab',cc_name:'Cyber Guild',type:'hackathon',preferred_venue:'Demo Hall 12',start_at:iso(15,8),end_at:iso(15,11),expected_capacity:60},
    {id:rows[0].id,event_title:'Neural Buildathon',cc_name:'Robotics & Systems',type:'hackathon',preferred_venue:'Demo Hall 12',start_at:iso(15,12),end_at:iso(15,17),expected_capacity:160},
    {id:rows[3].id,event_title:'Design Systems Lab',cc_name:'Data Lab',type:'workshop',preferred_venue:'PRP 203',start_at:iso(15,9),end_at:iso(15,15),expected_capacity:90},
  ]:approved;
  return fixture.map(row=>({...row,preferred_venue:quickMoves.get(row.id)??row.preferred_venue}));
}
if(search.get('quickVenue')==='1'){
 const timestamp='2026-12-24T00:00:00.000Z';
 venueRecords.set(quickHall.venue_id,{id:quickHall.venue_id,name:quickHall.venue_name,building:quickHall.building,capacity:quickHall.capacity,equipment:quickHall.equipment,active:true,created_at:timestamp,updated_at:timestamp,availability:[]});
 venueWindows.set(venueKey(quickHall.venue_id,'2027-02-15'),[{id:'20000000-0000-4000-8000-000000000091',start_at:iso(15,8),end_at:iso(15,20)}]);
}
const audits:Record<string,Audit[]>={};
const success=(data:unknown,status=200)=>Response.json({success:true,data},{status});
const failure=(status:number,code:string,message:string,data?:unknown)=>Response.json({success:false,code,message,data},{status});
const audit=(id:string,action:string,from_value:unknown,to_value:unknown)=>{(audits[id]??=[]).push({id:crypto.randomUUID(),proposal_id:id,actor_email:identity.email,action,from_value,to_value,created_at:new Date().toISOString()})};
const fixtureFetch:typeof fetch=async(input,init)=>{
 const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url,window.location.origin),p=url.pathname;
 if(url.origin!==window.location.origin||!p.startsWith('/api/v1/'))return failure(404,'NOT_FOUND','Synthetic fixture request only');
 const token=new Headers(init?.headers).get('Authorization');
 if(init?.signal?.aborted)throw new DOMException('Aborted','AbortError');
 if(!active||token!=='Bearer synthetic-token')return failure(401,'UNAUTHORIZED','Fixture login required');
 if(p==='/api/v1/admin/status')return success({isAdmin:permitted,isSuperAdmin:superAdmin});
 if(!permitted)return failure(403,'FORBIDDEN','Admin only');
 if(p==='/api/v1/admin/access'){
   if(!superAdmin)return failure(403,'FORBIDDEN','Super Admin only');
   if(init?.method==='PUT'){
     const {email,active}=JSON.parse(String(init.body));
     const updated={email,active,updated_at:new Date().toISOString(),updated_by:identity.email};
     const i=grants.findIndex(g=>g.email===email);if(i>=0)grants[i]=updated;else grants.push(updated);
     accessHistory.unshift({id:crypto.randomUUID(),actor_email:identity.email,target_email:email,action:active?'granted':'revoked',created_at:updated.updated_at});
     return success(updated);
   }
   return success({superAdmins:[identity.email],grants,history:accessHistory});
 }
 if(p==='/api/v1/admin/analytics'&&search.get('analytics')==='demo'){
  const from=url.searchParams.get('from')||'2027-02-15',to=url.searchParams.get('to')||'2027-02-21';
  const days=(Date.parse(to+'T00:00:00Z')-Date.parse(from+'T00:00:00Z'))/86400000+1;
  const includes=from<='2027-02-15'&&to>='2027-02-15';
  const counts=(approved=0,pending=0)=>({pending,under_consideration:0,approved,rejected:0});
  const group=(label:string,total:number,approved:number,expected_attendance:number)=>({label,total,statuses:counts(approved,total-approved),expected_attendance});
  return success({
   range:{from,to,days,time_zone:'Asia/Kolkata'},summary:{total_proposals:includes?3:0,statuses:includes?counts(2,1):counts(),expected_attendance:includes?180:0,
    registered_venues:2,configured_venues:includes?1:0,venues_without_configured_hours_with_bookings:includes?1:0,
    available_minutes:includes?480:0,utilized_minutes:includes?240:0,outside_availability_minutes:includes?60:0,utilization_percent:includes?50:null},
   by_club:includes?[group('Fixture Computing Club',2,1,100),group('Fixture Robotics Club',1,1,80)]:[],
   by_category:includes?[group('Technical',2,2,180),group('Uncategorized',1,0,0)]:[],
   by_type:includes?[group('hackathon',2,1,100),group('workshop',1,1,80)]:[],
   by_day:Array.from({length:days},(_,i)=>{const date=new Date(Date.parse(from+'T00:00:00Z')+i*86400000).toISOString().slice(0,10);return {date,total:date==='2027-02-15'?3:0,statuses:date==='2027-02-15'?counts(2,1):counts(),expected_attendance:date==='2027-02-15'?180:0}}),
   venues:[
    {venue_id:'20000000-0000-4000-8000-000000000181',name:'Fixture Analytics Hall',building:'Fixture building',capacity:200,registered:true,active:true,approved_bookings:includes?1:0,expected_attendance:includes?100:0,available_minutes:includes?480:0,booked_minutes:includes?240:0,utilized_minutes:includes?240:0,outside_availability_minutes:0,overlap_excess_minutes:0,utilization_percent:includes?50:null},
    {venue_id:'20000000-0000-4000-8000-000000000182',name:'Fixture Closed Analytics Hall',building:'Fixture building',capacity:100,registered:true,active:true,approved_bookings:includes?1:0,expected_attendance:includes?80:0,available_minutes:0,booked_minutes:includes?60:0,utilized_minutes:0,outside_availability_minutes:includes?60:0,overlap_excess_minutes:0,utilization_percent:null}
   ]
  });
 }
 if(p==='/api/v1/admin/venues'){
  const date=url.searchParams.get('date')||'2027-02-15';
  return success({date,venues:[...venueRecords.values()].map(v=>({...v,availability:venueWindows.get(venueKey(v.id,date))||[]}))});
 }
 const registryMatch=p.match(/^\/api\/v1\/admin\/venues\/([^/]+)(?:\/(availability))?$/);
 if(registryMatch&&init?.method==='PUT'){
  const id=registryMatch[1],previous=venueRecords.get(id);
  const body=JSON.parse(String(init.body));
  if(previous&&previous.updated_at!==body.expected_updated_at)return failure(409,'VENUE_VERSION_CONFLICT','This venue has changed. Refresh and try again.');
  const updated_at=new Date(Math.max(Date.now(),Date.parse(previous?.updated_at??'1970-01-01T00:00:00Z')+1)).toISOString();
  if(registryMatch[2]){
   if(!previous)return failure(404,'VENUE_NOT_FOUND','Venue not found');
   const windows=(body.windows as VenueWindowInput[]).map(w=>({...w,id:crypto.randomUUID()}));
   venueWindows.set(venueKey(id,body.date),windows);
   const updated={...previous,updated_at};venueRecords.set(id,updated);
   return success({...updated,availability:windows});
  }
  const {expected_updated_at,...metadata}=body as VenueInput;
  const saved={...metadata,id,created_at:previous?.created_at||updated_at,updated_at,availability:[]};
  venueRecords.set(id,saved);
  return success(saved);
 }
 const quickMatch=p.match(/^\/api\/v1\/admin\/proposal\/([^/]+)\/(venue-options|venue)$/);
 if(quickMatch&&search.get('quickVenue')==='1'){
  const booking=scheduledFixture().find(row=>row.id===quickMatch[1]);
  if(!booking)return failure(404,'NOT_FOUND','Fixture booking not found');
  const snapshot={id:booking.id,event_title:booking.event_title,preferred_venue:booking.preferred_venue,start_at:booking.start_at,end_at:booking.end_at,expected_capacity:booking.expected_capacity};
  if(quickMatch[2]==='venue-options')return success({booking:snapshot,options:snapshot.preferred_venue===quickHall.venue_name?[]:[{...quickHall,spare_capacity:quickHall.capacity-snapshot.expected_capacity}]});
  if(init?.method==='PUT'){
   const body=JSON.parse(String(init.body));
   if(body.venue_id!==quickHall.venue_id||body.expected.preferred_venue!==snapshot.preferred_venue||
      body.expected.start_at!==snapshot.start_at||body.expected.end_at!==snapshot.end_at||body.expected.expected_capacity!==snapshot.expected_capacity)
      return failure(409,'BOOKING_STALE','Fixture booking changed.');
   quickMoves.set(snapshot.id,quickHall.venue_name);
   return success({...snapshot,preferred_venue:quickHall.venue_name});
  }
 }
 const suggestionMatch=p.match(/^\/api\/v1\/admin\/proposal\/([^/]+)\/suggestions$/);
 if(suggestionMatch&&init?.method==='GET'){
  const row=rows.find(x=>x.id===decodeURIComponent(suggestionMatch[1]));
  if(!row)return failure(404,'NOT_FOUND','Proposal not found');
  const date=url.searchParams.get('date')||'2027-02-15',days=Number(url.searchParams.get('days')||1);
  const duration=Date.parse(row.end_at)-Date.parse(row.start_at);
  const start_at=new Date(date+'T14:00:00+05:30').toISOString();
  const suggestions=search.get('suggestionDate')===date?[{
   venue_id:'10000000-0000-4000-8000-000000009999',venue_name:'Fixture Alternative Hall',building:'Fixture Building',capacity:row.expected_capacity+20,
   start_at,end_at:new Date(Date.parse(start_at)+duration).toISOString(),shift_minutes:(Date.parse(start_at)-Date.parse(row.start_at))/60000,
   reasons:['20 spare seats above expected attendance','Within registered availability, with no approved booking overlap']
  }]:[];
  return success({date,days,duration_minutes:duration/60000,suggestions});
 }
 if(p==='/api/v1/admin/schedule'){
  const date=url.searchParams.get('date')||'2027-02-15';
  const from=Date.parse(date+'T00:00:00+05:30'),to=from+86400000;
  const fixture=scheduledFixture();
  const events=fixture.filter(row=>Date.parse(row.start_at)<to&&Date.parse(row.end_at)>from).map(row=>({id:row.id,event_title:row.event_title,cc_name:row.cc_name,type:row.type,preferred_venue:row.preferred_venue,start_at:row.start_at,end_at:row.end_at,expected_capacity:row.expected_capacity}));
  const inventory=[...venueRecords.values()].filter(v=>v.active).map(({id,name,building,capacity})=>({id,name,building,capacity,availability:venueWindows.get(venueKey(id,date))||[]}));
  return success({date,events,inventory,venues:[...new Set([...fixture.map(row=>row.preferred_venue),...inventory.map(row=>row.name)])]});
 }
 if(p==='/api/v1/admin/options')return success([...new Set(rows.map(x=>x.cc_name))].sort());
 if(p==='/api/v1/admin/all-submissions'){
  let data=[...rows];const q=url.searchParams;
  const searchText=(q.get('search')||'').toLowerCase();
  if(searchText)data=data.filter(x=>(x.event_title+' '+x.cc_name).toLowerCase().includes(searchText));
  for(const key of ['status','type'] as const)if(q.get(key))data=data.filter(x=>x[key]===q.get(key));
  if(q.get('club'))data=data.filter(x=>x.cc_name===q.get('club'));
  if(q.get('start_date'))data=data.filter(x=>x.start_at>=new Date(q.get('start_date')!.length===10?q.get('start_date')+'T00:00:00+05:30':q.get('start_date')!).toISOString());
  if(q.get('is_overnight'))data=data.filter(x=>x.is_overnight===(q.get('is_overnight')==='yes'));
  const dir=q.get('sortDirection')==='asc'?1:-1,sort=q.get('sortField');
  data.sort((a,b)=>dir*(sort==='capacity'?a.expected_capacity-b.expected_capacity:sort==='name'?a.event_title.localeCompare(b.event_title):a.start_at.localeCompare(b.start_at)));
  const limit=Number(q.get('limit')||10),page=Number(q.get('page')||1),total=data.length;
  return success({pagination:{page,limit,total,totalPages:Math.ceil(total/limit)},data:data.slice((page-1)*limit,page*limit)});
 }
 const documentMatch=p.match(/^\/api\/v1\/proposal\/([^/]+)\/documents(?:\/(budget|event_description))?$/);
 if(documentMatch){
  const row=rows.find(x=>x.id===decodeURIComponent(documentMatch[1]));
  if(!row)return failure(404,'NOT_FOUND','Proposal not found');
  if(!documentMatch[2])return success(row.id===rows[0].id?[{kind:'budget',file_name:'sample-budget.pdf',content_type:'application/pdf',updated_at:row.updated_at,url:'/api/v1/proposal/'+row.id+'/documents/budget'}]:[]);
  if(row.id!==rows[0].id||documentMatch[2]!=='budget')return failure(404,'NOT_FOUND','No fixture attachment');
  return new Response('%PDF-1.4 synthetic fixture',{headers:{'Content-Type':'application/pdf'}});
 }
 const match=p.match(/^\/api\/v1\/(admin\/)?proposal\/([^/]+)(?:\/([^/]+))?$/);
 if(!match)return failure(404,'NOT_FOUND','Unknown fixture endpoint');
 const id=decodeURIComponent(match[2]),action=match[3],row=rows.find(x=>x.id===id);
 if(!row)return failure(404,'NOT_FOUND','Proposal not found');
 if(!action)return success(row);
 if(action==='logo')return failure(404,'NOT_FOUND','No logo');
 if(action==='history')return success(audits[id]||[]);
 if(init?.method!=='PUT')return failure(405,'METHOD_NOT_ALLOWED','Method unsupported');
 const body=JSON.parse(String(init.body)),from={...row};
 if(action==='featured'){
  if(body.featured_rank!==null&&(!Number.isInteger(body.featured_rank)||body.featured_rank<0))return failure(400,'VALIDATION_ERROR','Rank must be a nonnegative integer');
  row.featured_rank=body.featured_rank;audit(id,'updated',{featured_rank:from.featured_rank},{featured_rank:row.featured_rank});return success(row)
 }
 if(action==='status'||action==='logistics'){
  const venue=action==='logistics'?body.preferred_venue:row.preferred_venue,start=action==='logistics'?body.start_at:row.start_at,end=action==='logistics'?body.end_at:row.end_at;
  const clash=rows.filter(x=>x.id!==row.id&&x.status==='approved'&&x.preferred_venue.toLowerCase()===venue.toLowerCase()&&x.start_at<end&&x.end_at>start);
  if((action==='logistics'||body.status==='approved')&&clash.length&&!body.force)return failure(409,'VENUE_CLASH','Venue and time clash',{clashes:clash.map(x=>({id:x.id,event_title:x.event_title,start_at:x.start_at,end_at:x.end_at}))});
  if(action==='status'){
   if(body.status==='rejected'&&!body.admin_note?.trim())return failure(400,'VALIDATION_ERROR','Reviewer note required');
   row.status=body.status;row.admin_note=body.admin_note||null;audit(id,'status_changed',{status:from.status,admin_note:from.admin_note},{status:row.status,admin_note:row.admin_note,force:body.force===true});
  }else{
   if(!venue||Date.parse(start)>=Date.parse(end))return failure(400,'VALIDATION_ERROR','Invalid logistics');
   row.preferred_venue=venue;row.start_at=start;row.end_at=end;row.duration_minutes=(Date.parse(end)-Date.parse(start))/60000;audit(id,'logistics_changed',{preferred_venue:from.preferred_venue,start_at:from.start_at,end_at:from.end_at},{preferred_venue:venue,start_at:start,end_at:end,force:body.force===true});
  }
  row.updated_at=new Date().toISOString();return success(row);
 }
 return failure(404,'NOT_FOUND','Unknown action');
};
const api=createApi(window.location.origin,auth,()=>window.dispatchEvent(new Event('yantra:session-lost')),fixtureFetch);
createRoot(document.getElementById('root')!).render(<App auth={auth} api={api} preview/>);
