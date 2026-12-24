import type {AnalyticsResult} from './analytics';
import type {VenueOptionsResult,VenueBookingSnapshot} from './venueChange';
import type {VenueRegistryDay,VenueRecord} from './venueRegistry';
import type {SuggestionResult} from './schedulingSuggestions';
import type {ScheduleDay} from './venueSchedule';
import type {AccessOverview,AdminApi,AuthPort,Audit,Conflict,List,ListParams,Proposal,StatusUpdate,LogisticsUpdate,ProposalDocument} from './contracts';
export class ApiError extends Error {
  constructor(readonly status:number,readonly code:string,message:string,readonly details?:unknown){super(message);this.name='ApiError'}
}
const urlId=(id:string)=>encodeURIComponent(id);
export function errorMessage(error:unknown){
  if(error instanceof ApiError){
    if(error.status===401)return 'Your session expired. Sign in again.';
    if(error.status===403)return 'You are not authorized to perform this action.';
    if(error.status===429)return 'Too many requests. Wait a moment and retry.';
    if(error.status>=500)return 'The proposal service is unavailable. Please retry.';
    if(error.code==='WRITE_CONFLICT')return 'This proposal changed during your review. Reopen it and try again.';
    if(error.code==='VALIDATION_ERROR'&&error.details&&typeof error.details==='object'){
      const fields=Object.entries(error.details).map(([key,value])=>key.replaceAll('_',' ')+': '+(Array.isArray(value)?value.join(', '):String(value)));
      if(fields.length)return fields.join(' • ');
    }
    return error.message || 'The request could not be completed.';
  }
  return 'The service could not be reached. Check the connection and retry.';
}
export function venueClashes(error:unknown):Conflict[]{
 if(!(error instanceof ApiError)||error.code!=='VENUE_CLASH'||!error.details||typeof error.details!=='object')return [];
 const value=(error.details as {clashes?:unknown}).clashes;
 if(!Array.isArray(value))return [];
 return value.filter((x):x is Conflict=>!!x&&typeof x==='object'&&typeof x.id==='string'&&typeof x.event_title==='string'&&typeof x.start_at==='string'&&typeof x.end_at==='string');
}
export function createApi(rawOrigin:string,auth:AuthPort,sessionLost:()=>void,fetcher:typeof fetch=fetch):AdminApi {
  const base=new URL(rawOrigin);
  if(!['http:','https:'].includes(base.protocol)||base.username||base.password||base.pathname!=='/'||base.search||base.hash)throw new Error('NEXT_PUBLIC_API_URL must be an API origin');
  const origin=base.origin;
  async function request(path:string,signal?:AbortSignal,body?:unknown){
    if(signal?.aborted)throw new DOMException('Aborted','AbortError');
    const token=await auth.token().catch(()=>{
      if(signal?.aborted)throw new DOMException('Aborted','AbortError');
      sessionLost();throw new ApiError(401,'UNAUTHORIZED','Sign in required');
    });
    if(signal?.aborted)throw new DOMException('Aborted','AbortError');
    const response=await fetcher(origin+'/api/v1'+path,{method:body===undefined?'GET':'PUT',signal,cache:'no-store',headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
    if(!signal?.aborted&&(response.status===401||response.status===403))sessionLost();
    return response;
  }
  async function json<T>(path:string,signal?:AbortSignal,body?:unknown):Promise<T>{
    const response=await request(path,signal,body);
    const result=await response.json().catch(()=>null) as {success?:boolean;data?:unknown;message?:string;code?:string}|null;
    if(!response.ok||result?.success!==true)throw new ApiError(response.status,result?.code||'REQUEST_FAILED',result?.message||'Request failed',result?.data);
    return result.data as T;
  }
  return {
    venues:(date,signal)=>json<VenueRegistryDay>('/admin/venues'+(date?'?date='+encodeURIComponent(date):''),signal),
    saveVenue:(id,body)=>json<Omit<VenueRecord,'availability'>>('/admin/venues/'+urlId(id),undefined,body),
    saveVenueAvailability:(id,date,windows,expectedUpdatedAt)=>json<VenueRecord>('/admin/venues/'+urlId(id)+'/availability',undefined,{date,windows,expected_updated_at:expectedUpdatedAt}),
    analytics:(range,signal)=>json<AnalyticsResult>('/admin/analytics'+(range?'?'+new URLSearchParams({from:range.from,to:range.to}):''),signal),
    venueOptions:(id,signal)=>json<VenueOptionsResult>('/admin/proposal/'+urlId(id)+'/venue-options',signal),
    moveVenue:(id,body)=>json<VenueBookingSnapshot>('/admin/proposal/'+urlId(id)+'/venue',undefined,body),
    suggestions:(id,params,signal)=>{const query=new URLSearchParams();for(const [key,value] of Object.entries(params))if(value!==undefined)query.set(key,String(value));return json<SuggestionResult>('/admin/proposal/'+urlId(id)+'/suggestions?'+query,signal)},
    scheduleDay:(date,signal)=>json<ScheduleDay>('/admin/schedule'+(date?'?date='+encodeURIComponent(date):''),signal),
    accessRole:signal=>json<{isAdmin:boolean;isSuperAdmin:boolean}>('/admin/status',signal),
    accessOverview:signal=>json<AccessOverview>('/admin/access',signal),
    setAdminAccess:(email,active)=>json<{email:string;active:boolean}>('/admin/access',undefined,{email,active}),
    async role(signal){return (await json<{isAdmin:boolean}>('/admin/status',signal)).isAdmin===true},
    options:signal=>json<string[]>('/admin/options',signal),
    list(params,signal){const query=new URLSearchParams();for(const [key,value] of Object.entries(params))if(value!==undefined&&value!=='')query.set(key,String(value));return json<List<Proposal>>('/admin/all-submissions?'+query.toString(),signal)},
    proposal:(id,signal)=>json<Proposal>('/proposal/'+urlId(id),signal),
    history:(id,signal)=>json<Audit[]>('/admin/proposal/'+urlId(id)+'/history',signal),
    async logo(id,signal){const r=await request('/proposal/'+urlId(id)+'/logo',signal);if(!r.ok)throw new ApiError(r.status,'LOGO_UNAVAILABLE','Logo unavailable');const mime=r.headers.get('Content-Type')?.split(';')[0];if(!mime||!['image/png','image/jpeg','image/webp'].includes(mime))throw new Error('Unexpected logo format');return r.blob()},
    documents:(id,signal)=>json<ProposalDocument[]>('/proposal/'+urlId(id)+'/documents',signal),
    async document(id,kind,signal){
      if(kind!=='budget'&&kind!=='event_description')throw new Error('Unsupported attachment type');
      const r=await request('/proposal/'+urlId(id)+'/documents/'+kind,signal);
      if(!r.ok)throw new ApiError(r.status,'DOCUMENT_UNAVAILABLE','Attachment unavailable');
      const mime=r.headers.get('Content-Type')?.split(';')[0];
      if(!mime||!['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(mime))throw new Error('Unexpected document format');
      return r.blob();
    },
    status:(id,body:StatusUpdate)=>json<Proposal>('/admin/proposal/'+urlId(id)+'/status',undefined,body),
    logistics:(id,body:LogisticsUpdate)=>json<Proposal>('/admin/proposal/'+urlId(id)+'/logistics',undefined,body),
    featured:(id,rank)=>json<Proposal>('/admin/proposal/'+urlId(id)+'/featured',undefined,{featured_rank:rank})
  }
}
