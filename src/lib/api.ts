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
    if(error.status===403){
      if(error.code==='FORBIDDEN_DOMAIN')return 'Use a verified VIT institutional email address.';
      if(error.code==='EMAIL_NOT_VERIFIED')return 'Verify your institutional email address before signing in.';
      if(error.code==='CORS_DENIED')return 'This admin origin is not allowed by the proposal service.';
      return 'You are not authorized to perform this action.';
    }
    if(error.status===429)return 'Too many requests. Wait a moment and retry.';
    if(error.status>=500)return 'The proposal service is unavailable. Please retry.';
    if(error.code==='WRITE_CONFLICT')return 'This proposal changed during your review. Reopen it and try again.';
    if(error.code==='VALIDATION_ERROR'&&error.details&&typeof error.details==='object'){
      const fields=Object.entries(error.details).map(([key,value])=>key.replaceAll('_',' ')+': '+(Array.isArray(value)?value.join(', '):String(value)));
      if(fields.length)return fields.join(' • ');
    }
    return error.message || 'The request could not be completed.';
  }
  if(error instanceof Error&&error.message&&!(error instanceof TypeError))return error.message;
  return 'The service could not be reached. Check the connection and retry.';
}
export function venueClashes(error:unknown):Conflict[]{
 if(!(error instanceof ApiError)||error.code!=='VENUE_CLASH'||!error.details||typeof error.details!=='object')return [];
 const value=(error.details as {clashes?:unknown}).clashes;
 if(!Array.isArray(value))return [];
 return value.filter((x):x is Conflict=>!!x&&typeof x==='object'&&typeof x.id==='string'&&typeof x.event_title==='string'&&typeof x.start_at==='string'&&typeof x.end_at==='string');
}
interface PendingGet<T = unknown> {
  key:string;
  controller:AbortController;
  active:number;
  settled:boolean;
  promise:Promise<T>;
}
export function createApi(rawOrigin:string,auth:AuthPort,sessionLost:()=>void,fetcher:typeof fetch=fetch,permissionLost?:()=>void):AdminApi {
  const base=new URL(rawOrigin);
  if(!['http:','https:'].includes(base.protocol)||base.username||base.password||base.pathname!=='/'||base.search||base.hash)throw new Error('NEXT_PUBLIC_API_URL must be an API origin');
  const origin=base.origin;
  const pendingGets=new Map<string,PendingGet>();
  function scheduleAbort(entry:PendingGet){
    if(entry.active!==0||entry.settled)return;
    setTimeout(()=>{
      if(entry.active!==0||entry.settled)return;
      if(pendingGets.get(entry.key)===entry)pendingGets.delete(entry.key);
      entry.controller.abort();
    },0);
  }
  function subscribeToGet<T>(entry:PendingGet<T>,signal?:AbortSignal):Promise<T>{
    if(signal?.aborted)return Promise.reject(new DOMException('Aborted','AbortError'));
    entry.active++;
    let finished=false;
    return new Promise<T>((resolve,reject)=>{
      const onAbort=()=>{
        if(finished)return;
        finished=true;
        entry.active--;
        scheduleAbort(entry);
        reject(new DOMException('Aborted','AbortError'));
      };
      signal?.addEventListener('abort',onAbort,{once:true});
      entry.promise.then(
        value=>{
          signal?.removeEventListener('abort',onAbort);
          if(finished)return;
          finished=true;
          resolve(value);
        },
        error=>{
          signal?.removeEventListener('abort',onAbort);
          if(finished)return;
          finished=true;
          reject(error);
        }
      );
    });
  }
  function dedupeGet<T>(key:string,load:(signal:AbortSignal)=>Promise<T>,signal?:AbortSignal):Promise<T>{
    if(signal?.aborted)return Promise.reject(new DOMException('Aborted','AbortError'));
    let entry=pendingGets.get(key) as PendingGet<T>|undefined;
    if(!entry){
      const controller=new AbortController();
      const created={key,controller,active:0,settled:false} as PendingGet<T>;
      created.promise=load(controller.signal).finally(()=>{
        created.settled=true;
        if(pendingGets.get(key)===created)pendingGets.delete(key);
      });
      created.promise.catch(()=>{});
      entry=created;
      pendingGets.set(key,entry);
    }
    return subscribeToGet(entry,signal);
  }
  async function parseFailure(response:Response){
    const result=await response.json().catch(()=>null) as {data?:unknown;message?:string;code?:string}|null;
    return new ApiError(response.status,result?.code||'REQUEST_FAILED',result?.message||'Request failed',result?.data);
  }
  async function request(path:string,signal?:AbortSignal,body?:unknown){
    if(body!==undefined)pendingGets.clear();
    if(signal?.aborted)throw new DOMException('Aborted','AbortError');
    const token=await auth.token().catch(()=>{
      if(signal?.aborted)throw new DOMException('Aborted','AbortError');
      sessionLost();throw new ApiError(401,'UNAUTHORIZED','Sign in required');
    });
    if(signal?.aborted)throw new DOMException('Aborted','AbortError');
    const response=await fetcher(origin+'/api/v1'+path,{method:body===undefined?'GET':'PUT',signal,cache:'no-store',headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
    if(!signal?.aborted&&response.status===401)sessionLost();
    if(!signal?.aborted&&response.status===403&&permissionLost&&path!=='/admin/status')permissionLost();
    return response;
  }
  async function json<T>(path:string,signal?:AbortSignal,body?:unknown):Promise<T>{
    const response=await request(path,signal,body);
    const result=await response.json().catch(()=>null) as {success?:boolean;data?:unknown;message?:string;code?:string}|null;
    if(!response.ok||result?.success!==true)throw new ApiError(response.status,result?.code||'REQUEST_FAILED',result?.message||'Request failed',result?.data);
    return result.data as T;
  }
  function getJson<T>(path:string,signal?:AbortSignal){return dedupeGet(path,effectiveSignal=>json<T>(path,effectiveSignal),signal)}
  function resource(path:string,signal:AbortSignal|undefined,validate:(response:Response)=>Promise<Blob>){
    return dedupeGet('resource:'+path,async effectiveSignal=>{
      const response=await request(path,effectiveSignal);
      if(!response.ok)throw await parseFailure(response);
      return validate(response);
    },signal);
  }
  return {
    venues:(date,signal)=>getJson<VenueRegistryDay>('/admin/venues'+(date?'?date='+encodeURIComponent(date):''),signal),
    saveVenue:(id,body)=>json<Omit<VenueRecord,'availability'>>('/admin/venues/'+urlId(id),undefined,body),
    saveVenueAvailability:(id,date,windows,expectedUpdatedAt)=>json<VenueRecord>('/admin/venues/'+urlId(id)+'/availability',undefined,{date,windows,expected_updated_at:expectedUpdatedAt}),
    analytics:(range,signal)=>getJson<AnalyticsResult>('/admin/analytics'+(range?'?'+new URLSearchParams({from:range.from,to:range.to}):''),signal),
    venueOptions:(id,signal)=>getJson<VenueOptionsResult>('/admin/proposal/'+urlId(id)+'/venue-options',signal),
    moveVenue:(id,body)=>json<VenueBookingSnapshot>('/admin/proposal/'+urlId(id)+'/venue',undefined,body),
    suggestions:(id,params,signal)=>{const query=new URLSearchParams();for(const [key,value] of Object.entries(params))if(value!==undefined)query.set(key,String(value));return getJson<SuggestionResult>('/admin/proposal/'+urlId(id)+'/suggestions?'+query,signal)},
    scheduleDay:(date,signal)=>getJson<ScheduleDay>('/admin/schedule'+(date?'?date='+encodeURIComponent(date):''),signal),
    accessRole:signal=>getJson<{isAdmin:boolean;isSuperAdmin:boolean}>('/admin/status',signal),
    accessOverview:signal=>getJson<AccessOverview>('/admin/access',signal),
    setAdminAccess:(email,active)=>json<{email:string;active:boolean}>('/admin/access',undefined,{email,active}),
    async role(signal){return (await getJson<{isAdmin:boolean}>('/admin/status',signal)).isAdmin===true},
    options:signal=>getJson<string[]>('/admin/options',signal),
    list(params,signal){const query=new URLSearchParams();for(const [key,value] of Object.entries(params))if(value!==undefined&&value!=='')query.set(key,String(value));return getJson<List<Proposal>>('/admin/all-submissions?'+query.toString(),signal)},
    proposal:(id,signal)=>getJson<Proposal>('/proposal/'+urlId(id),signal),
    history:(id,signal)=>getJson<Audit[]>('/admin/proposal/'+urlId(id)+'/history',signal),
    logo:(id,signal)=>resource('/proposal/'+urlId(id)+'/logo',signal,async r=>{
      const mime=r.headers.get('Content-Type')?.split(';')[0];
      if(!mime||!['image/png','image/jpeg','image/webp'].includes(mime))throw new ApiError(415,'LOGO_UNAVAILABLE','Unexpected logo format');
      return r.blob();
    }),
    documents:(id,signal)=>getJson<ProposalDocument[]>('/proposal/'+urlId(id)+'/documents',signal),
    document:(id,kind,signal)=>{
      if(kind!=='budget'&&kind!=='event_description')return Promise.reject(new ApiError(400,'INVALID_DOCUMENT_KIND','Unsupported attachment type'));
      return resource('/proposal/'+urlId(id)+'/documents/'+kind,signal,async r=>{
        const mime=r.headers.get('Content-Type')?.split(';')[0];
        if(!mime||!['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(mime))throw new ApiError(415,'DOCUMENT_UNAVAILABLE','Unexpected document format');
        return r.blob();
      });
    },
    status:(id,body:StatusUpdate)=>json<Proposal>('/admin/proposal/'+urlId(id)+'/status',undefined,body),
    logistics:(id,body:LogisticsUpdate)=>json<Proposal>('/admin/proposal/'+urlId(id)+'/logistics',undefined,body),
    featured:(id,rank)=>json<Proposal>('/admin/proposal/'+urlId(id)+'/featured',undefined,{featured_rank:rank})
  }
}
