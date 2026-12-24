// Development-only synthetic preview. Not imported by the production entry.
import {createRoot} from 'react-dom/client';
import {App} from '../src/App';
import {createApi} from '../src/api';
import type {AccessEvent,AccessGrant,AuthPort,Audit,EventType,Proposal,Status} from '../src/contracts';
import '../src/styles.css';
import '../src/faculty.css';
const search=new URLSearchParams(window.location.search);
let active=search.get('session')!=='none';
const permitted=search.get('role')!=='denied';
const superAdmin=search.get('role')==='super';
const grants:AccessGrant[]=[];const accessHistory:AccessEvent[]=[];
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
 if(p==='/api/v1/admin/schedule'){
  const date=url.searchParams.get('date')||'2027-02-15';
  const from=Date.parse(date+'T00:00:00+05:30'),to=from+86400000;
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
  const events=fixture.filter(row=>Date.parse(row.start_at)<to&&Date.parse(row.end_at)>from).map(row=>({id:row.id,event_title:row.event_title,cc_name:row.cc_name,type:row.type,preferred_venue:row.preferred_venue,start_at:row.start_at,end_at:row.end_at,expected_capacity:row.expected_capacity}));
  return success({date,events,venues:[...new Set(fixture.map(row=>row.preferred_venue))]});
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
