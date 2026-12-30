import {validAnalyticsRange,type AnalyticsResult} from './analytics';
import {validateApiOrigin} from './config';
import type {VenueOptionsResult,VenueBookingSnapshot} from './venueChange';
import type {VenueRegistryDay,VenueRecord} from './venueRegistry';
import type {SuggestionResult} from './schedulingSuggestions';
import type {ScheduleDay} from './venueSchedule';
import type {AccessOverview,AccessUpdateResult,AdminApi,AdminProposal,AuthPort,Audit,Conflict,List,LogisticsUpdate,Proposal,ProposalDocument,StatusUpdate} from './contracts';
export class ApiError extends Error {
  readonly status:number;readonly code:string;readonly details?:unknown;readonly retryAfter?:number;
  constructor(status:number,code:string,message:string,details?:unknown,meta?:{retryAfter?:string|null}){
    super(message);this.name='ApiError';this.status=status;this.code=code;this.details=details;
    const retry=meta?.retryAfter?Number(meta.retryAfter):NaN;
    if(Number.isFinite(retry)&&retry>0)this.retryAfter=Math.ceil(retry);
  }
}
export function isAbortError(error:unknown){
  return !!error&&typeof error==='object'&&(error as {name?:string}).name==='AbortError';
}
const abortError=()=>new DOMException('Aborted','AbortError');
const urlId=(id:string)=>encodeURIComponent(id);
const fieldLabel=(key:string)=>key.replaceAll('_',' ');
function formatDetailValue(value:unknown):string{
  if(value===null||value===undefined||value==='')return '';
  if(Array.isArray(value))return value.map(formatDetailValue).filter(Boolean).join(', ');
  if(typeof value==='object')return Object.entries(value as Record<string,unknown>).map(([key,item])=>fieldLabel(key)+': '+formatDetailValue(item)).filter(Boolean).join('; ');
  return String(value);
}
export function validationDetails(details:unknown):{form:string[];fields:string[]}{
  const form:string[]=[],fields:string[]=[];
  if(!details||typeof details!=='object'||Array.isArray(details))return {form,fields};
  for(const [key,value] of Object.entries(details as Record<string,unknown>)){
    const text=formatDetailValue(value);if(!text)continue;
    if(key==='_form')form.push(text);else fields.push(fieldLabel(key)+': '+text);
  }
  return {form,fields};
}
export function capacityConflict(error:unknown):{capacity:number;expected_capacity:number}|null{
  if(!(error instanceof ApiError)||error.code!=='VENUE_CAPACITY'||!error.details||typeof error.details!=='object')return null;
  const value=error.details as {capacity?:unknown;expected_capacity?:unknown};
  return typeof value.capacity==='number'&&typeof value.expected_capacity==='number'?{capacity:value.capacity,expected_capacity:value.expected_capacity}:null;
}
export interface VenueBookingConflict {id:string;event_title:string;preferred_venue?:string;expected_capacity?:number;start_at:string;end_at:string}
export function venueBookingConflicts(error:unknown):VenueBookingConflict[]{
  if(!(error instanceof ApiError)||error.code!=='VENUE_HAS_BOOKINGS'||!error.details||typeof error.details!=='object')return [];
  const value=(error.details as {bookings?:unknown}).bookings;
  if(!Array.isArray(value))return [];
  return value.filter((x):x is VenueBookingConflict=>!!x&&typeof x==='object'&&typeof x.id==='string'&&typeof x.event_title==='string'&&typeof x.start_at==='string'&&typeof x.end_at==='string');
}
const codeMessages:Record<string,string>={
  NETWORK_ERROR:'The service could not be reached. Check the connection and retry.',
  DATABASE_BUSY:'The database is busy. Please retry in a moment.',
  DATABASE_UNAVAILABLE:'The proposal service is unavailable. Please retry.',
  WRITE_CONFLICT:'This record changed since you loaded it. Reload and review the latest version.',
  BOOKING_STALE:'This booking changed since it was loaded. Refresh the schedule and review the latest values.',
  BOOKING_NOT_APPROVED:'Only approved events can be moved from the timeline.',
  BOOKING_ALREADY_STARTED:'This event has already started. Review its logistics instead of moving it from the timeline.',
  VENUE_UNCHANGED:'Choose a different venue.',
  VENUE_CLASH:'Venue and time clash. Review the conflicting events and choose another slot or venue.',
  VENUE_NOT_FOUND:'The selected venue is no longer available.',
  RATE_LIMIT_UNAVAILABLE:'Rate limiting is temporarily unavailable. Please retry.',
  INVALID_PROPOSAL_DURATION:'Correct the event start and end times before scheduling or moving it.',
  SCHEDULE_DURATION_TOO_LONG:'Suggestions support events up to seven days. Schedule this longer event manually.',
  EDIT_LOCKED:'This proposal cannot be edited in its current review status.',
  INVALID_DOCUMENT:'The attachment is not a valid PDF or Word document.',
  INVALID_DOCUMENT_KIND:'Unsupported attachment type.',
  INVALID_FILE_NAME:'Use a valid attachment file name with an extension matching its type.',
  INVALID_LOGO:'Select a valid PNG, JPEG or WebP image within 1–10000 pixels.',
  PROTECTED_ADMIN:'Super Admin access is protected and cannot be changed here.',
  VENUE_VERSION_CONFLICT:'This venue changed since it was loaded. Refresh and try again.',
  VENUE_NAME_EXISTS:'A venue with this name already exists.',
  VENUE_REFERENCED:'This venue is referenced by proposals. Keep its name or create a new venue.',
  VENUE_NOT_REGISTERED:'Register this venue or choose a registered venue before saving.',
  VENUE_INACTIVE:'This venue is archived and cannot accept new assignments.',
  VENUE_UNAVAILABLE:'This event is not fully covered by the venue’s configured availability.',
  VENUE_AVAILABILITY_CONFLICT:'Existing availability spans the date boundary. Refresh and review the latest hours.',
  FORBIDDEN_DOMAIN:'Use a verified VIT institutional email address.',
  EMAIL_NOT_VERIFIED:'Verify your institutional email address before signing in.',
  CORS_DENIED:'This admin origin is not allowed by the proposal service.',
  NOT_FOUND:'The requested record is no longer available.',
};
export function errorMessage(error:unknown){
  if(isAbortError(error))return 'The request was cancelled.';
  if(error instanceof ApiError){
    if(error.code==='VALIDATION_ERROR'){
      const {form,fields}=validationDetails(error.details),parts=[...form,...fields];
      if(parts.length)return parts.join(' • ');
    }
    if(error.code==='VENUE_CAPACITY'){
      const conflict=capacityConflict(error);
      if(conflict)return 'Venue capacity ('+conflict.capacity.toLocaleString('en-IN')+') is below expected attendance ('+conflict.expected_capacity.toLocaleString('en-IN')+').';
    }
    if(error.code==='VENUE_HAS_BOOKINGS'){
      const bookings=venueBookingConflicts(error);
      if(bookings.length)return 'This change conflicts with '+bookings.length+' approved booking'+(bookings.length===1?'':'s')+'. Review the listed bookings and coverage.';
    }
    if(error.code==='RATE_LIMITED'||error.status===429)
      return error.retryAfter?'Too many requests. Retry in '+error.retryAfter+' second'+(error.retryAfter===1?'':'s')+'.':'Too many requests. Wait a moment and retry.';
    const mapped=codeMessages[error.code];
    if(mapped)return mapped;
    if(error.status===401)return 'Your session expired. Sign in again.';
    if(error.status===403)return 'You are not authorized to perform this action.';
    if(error.status>=500)return 'The proposal service is unavailable. Please retry.';
    return error.message||'The request could not be completed.';
  }
  if(error instanceof Error&&error.message&&!(error instanceof TypeError)&&!isAbortError(error))return error.message;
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
  invalidated:boolean;
  promise:Promise<T>;
}
function withTimeout<T>(promise:Promise<T>,ms:number,onTimeout:()=>Error,signal?:AbortSignal):Promise<T>{
  return new Promise<T>((resolve,reject)=>{
    if(signal?.aborted){reject(abortError());return;}
    let done=false;
    const finish=(action:()=>void)=>{if(done)return;done=true;cleanup();action();};
    const onAbort=()=>finish(()=>reject(abortError()));
    const timer=setTimeout(()=>finish(()=>reject(onTimeout())),ms);
    const cleanup=()=>{clearTimeout(timer);signal?.removeEventListener('abort',onAbort);};
    signal?.addEventListener('abort',onAbort,{once:true});
    promise.then(value=>finish(()=>resolve(value)),error=>finish(()=>reject(error)));
  });
}
export function createApi(rawOrigin:string,auth:AuthPort,sessionLost:()=>void,fetcher:typeof fetch=fetch,permissionLost?:()=>void):AdminApi {
  const origin=validateApiOrigin(rawOrigin);
  const pendingGets=new Map<string,PendingGet>();
  function scheduleAbort(entry:PendingGet){
    if(entry.active!==0||entry.settled)return;
    setTimeout(()=>{
      if(entry.active!==0||entry.settled)return;
      if(pendingGets.get(entry.key)===entry)pendingGets.delete(entry.key);
      entry.controller.abort();
    },0);
  }
  function invalidatePendingGets(){
    for(const [key,entry] of pendingGets){
      if(key==='/admin/status')continue;
      entry.invalidated=true;
      pendingGets.delete(key);
      entry.controller.abort();
    }
  }
  function subscribeToGet<T>(entry:PendingGet<T>,signal?:AbortSignal):Promise<T>{
    if(signal?.aborted)return Promise.reject(abortError());
    entry.active++;
    let finished=false;
    const release=()=>{if(entry.active>0)entry.active--;};
    return new Promise<T>((resolve,reject)=>{
      const onAbort=()=>{
        if(finished)return;
        finished=true;release();scheduleAbort(entry);
        reject(abortError());
      };
      signal?.addEventListener('abort',onAbort,{once:true});
      entry.promise.then(
        value=>{
          signal?.removeEventListener('abort',onAbort);
          if(finished)return;
          finished=true;release();resolve(value);
        },
        error=>{
          signal?.removeEventListener('abort',onAbort);
          if(finished)return;
          finished=true;release();reject(error);
        }
      );
    });
  }
  function dedupeGet<T>(key:string,load:(signal:AbortSignal)=>Promise<T>,signal?:AbortSignal):Promise<T>{
    if(signal?.aborted)return Promise.reject(abortError());
    let entry=pendingGets.get(key) as PendingGet<T>|undefined;
    if(!entry){
      const controller=new AbortController();
      const created={key,controller,active:0,settled:false,invalidated:false} as PendingGet<T>;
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
    return new ApiError(response.status,result?.code||'REQUEST_FAILED',result?.message||'Request failed',result?.data,{retryAfter:response.headers.get('Retry-After')});
  }
  async function obtainToken(signal?:AbortSignal){
    try{
      return await withTimeout(auth.token(),15_000,()=>new ApiError(0,'NETWORK_ERROR','The authentication service timed out. Please retry.'),signal);
    }catch(error){
      if(error instanceof ApiError||isAbortError(error))throw error;
      const authError=error as {name?:string;kind?:string;message?:string};
      const signedOut=authError?.name==='AuthError'?authError.kind==='signed-out':/sign in|no fixture session|unauthori[sz]ed|not authenticated/i.test(authError?.message??'');
      if(signedOut){invalidatePendingGets();sessionLost();throw new ApiError(401,'UNAUTHORIZED','Sign in required');}
      throw new ApiError(0,'NETWORK_ERROR','The authentication service could not be reached. Please retry.');
    }
  }
  async function send(path:string,signal:AbortSignal|undefined,body:unknown,token:string){
    const url=origin+'/api/v1'+path;
    const init:RequestInit={method:body===undefined?'GET':'PUT',cache:'no-store',credentials:'omit',headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})};
    const controller=new AbortController();
    const onAbort=()=>controller.abort();
    if(signal){if(signal.aborted)controller.abort();else signal.addEventListener('abort',onAbort,{once:true});}
    try{
      return await withTimeout(
        fetcher(url,{...init,signal:controller.signal}),
        30_000,
        ()=>{controller.abort();return new ApiError(0,'NETWORK_ERROR','The request timed out. Please retry.');},
        signal,
      );
    }finally{signal?.removeEventListener('abort',onAbort);}
  }
  function handleFailure(response:Response,path:string,code?:string){
    if(response.status===401){invalidatePendingGets();sessionLost();}
    else if(response.status===403&&permissionLost&&path!=='/admin/status'&&code==='FORBIDDEN')permissionLost();
  }
  async function request(path:string,signal?:AbortSignal,body?:unknown){
    if(signal?.aborted)throw abortError();
    let token=await obtainToken(signal);
    if(signal?.aborted)throw abortError();
    let response=await send(path,signal,body,token);
    if(response.status===401&&!signal?.aborted){
      await response.body?.cancel().catch(()=>{});
      token=await obtainToken(signal);
      if(signal?.aborted)throw abortError();
      response=await send(path,signal,body,token);
    }
    if(body!==undefined)invalidatePendingGets();
    return response;
  }
  async function json<T>(path:string,signal?:AbortSignal,body?:unknown):Promise<T>{
    const response=await request(path,signal,body);
    const result=await response.json().catch(()=>null) as {success?:boolean;data?:unknown;message?:string;code?:string}|null;
    handleFailure(response,path,result?.code);
    if(!response.ok||result?.success!==true)throw new ApiError(response.status,result?.code||'REQUEST_FAILED',result?.message||'Request failed',result?.data,{retryAfter:response.headers.get('Retry-After')});
    return result.data as T;
  }
  function getJson<T>(path:string,signal?:AbortSignal){return dedupeGet(path,effectiveSignal=>json<T>(path,effectiveSignal),signal)}
  function resource(path:string,signal:AbortSignal|undefined,validate:(response:Response)=>Promise<Blob>){
    return dedupeGet('resource:'+path,async effectiveSignal=>{
      const response=await request(path,effectiveSignal);
      if(!response.ok){const failure=await parseFailure(response);handleFailure(response,path,failure.code);throw failure;}
      return validate(response);
    },signal);
  }
  const normalizeMime=(value:string|null)=>value?.split(';')[0]?.trim().toLowerCase();
  const api:AdminApi={
    venues:(date,signal)=>getJson<VenueRegistryDay>('/admin/venues'+(date?'?date='+encodeURIComponent(date):''),signal),
    saveVenue:(id,body)=>json<Omit<VenueRecord,'availability'>>('/admin/venues/'+urlId(id),undefined,body),
    saveVenueAvailability:(id,date,windows,expectedUpdatedAt)=>json<VenueRecord>('/admin/venues/'+urlId(id)+'/availability',undefined,{date,windows,expected_updated_at:expectedUpdatedAt}),
    analytics:(range,signal)=>{
      if(range&&!validAnalyticsRange(range))return Promise.reject(new ApiError(400,'VALIDATION_ERROR','Choose an inclusive range of 1–31 valid IST dates.'));
      return getJson<AnalyticsResult>('/admin/analytics'+(range?'?'+new URLSearchParams({from:range.from,to:range.to}):''),signal);
    },
    venueOptions:(id,signal)=>getJson<VenueOptionsResult>('/admin/proposal/'+urlId(id)+'/venue-options',signal),
    moveVenue:(id,body)=>json<VenueBookingSnapshot>('/admin/proposal/'+urlId(id)+'/venue',undefined,body),
    suggestions:(id,params,signal)=>{
      const query=new URLSearchParams();
      for(const key of ['date','days','limit'] as const){const value=params[key];if(value!==undefined)query.set(key,String(value));}
      const suffix=query.size?'?'+query.toString():'';
      return getJson<SuggestionResult>('/admin/proposal/'+urlId(id)+'/suggestions'+suffix,signal);
    },
    scheduleDay:(date,signal)=>getJson<ScheduleDay>('/admin/schedule'+(date?'?date='+encodeURIComponent(date):''),signal),
    accessRole:signal=>getJson<{isAdmin:boolean;isSuperAdmin:boolean}>('/admin/status',signal),
    accessOverview:signal=>getJson<AccessOverview>('/admin/access',signal),
    setAdminAccess:(email,active)=>json<AccessUpdateResult>('/admin/access',undefined,{email,active}),
    async role(signal){return (await getJson<{isAdmin:boolean}>('/admin/status',signal)).isAdmin===true},
    options:signal=>getJson<string[]>('/admin/options',signal),
    list(params,signal){
      const query=new URLSearchParams();
      for(const [key,value] of Object.entries(params))if(value!==undefined&&value!=='')query.set(key,String(value));
      const suffix=query.size?'?'+query.toString():'';
      return getJson<List<AdminProposal>>('/admin/all-submissions'+suffix,signal);
    },
    proposal:(id,signal)=>getJson<Proposal>('/proposal/'+urlId(id),signal),
    history:(id,signal)=>getJson<Audit[]>('/admin/proposal/'+urlId(id)+'/history',signal),
    logo:(id,signal)=>resource('/proposal/'+urlId(id)+'/logo',signal,async r=>{
      const mime=normalizeMime(r.headers.get('Content-Type'));
      if(!mime||!['image/png','image/jpeg','image/webp'].includes(mime))throw new ApiError(415,'LOGO_UNAVAILABLE','Unexpected logo format');
      return r.blob();
    }),
    documents:(id,signal)=>getJson<ProposalDocument[]>('/proposal/'+urlId(id)+'/documents',signal),
    document:(id,kind,signal)=>{
      if(kind!=='budget'&&kind!=='event_description')return Promise.reject(new ApiError(400,'INVALID_DOCUMENT_KIND','Unsupported attachment type'));
      return resource('/proposal/'+urlId(id)+'/documents/'+kind,signal,async r=>{
        const mime=normalizeMime(r.headers.get('Content-Type'));
        if(!mime||!['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(mime))throw new ApiError(415,'DOCUMENT_UNAVAILABLE','Unexpected document format');
        return r.blob();
      });
    },
    status:(id,body:StatusUpdate)=>json<Proposal>('/admin/proposal/'+urlId(id)+'/status',undefined,body),
    logistics:(id,body:LogisticsUpdate)=>json<Proposal>('/admin/proposal/'+urlId(id)+'/logistics',undefined,body),
    featured:(id,rank)=>json<Proposal>('/admin/proposal/'+urlId(id)+'/featured',undefined,{featured_rank:rank}),
    reset:invalidatePendingGets,
  };
  return api;
}
