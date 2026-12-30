import type {AnalyticsRange,AnalyticsResult} from './analytics';
import type {VenueOptionsResult,VenueMoveInput,VenueBookingSnapshot} from './venueChange';
import type {VenueRegistryDay,VenueInput,VenueWindowInput,VenueRecord} from './venueRegistry';
import type {SuggestionParams,SuggestionResult} from './schedulingSuggestions';
import type {ScheduleDay} from './venueSchedule';
export type Status = 'pending' | 'under_consideration' | 'approved' | 'rejected';
export type EventType = 'tech_competition' | 'hackathon' | 'workshop' | 'tech_talk';
export type Provider = 'google' | 'microsoft';
export interface Identity { name: string; email: string }
export interface AuthPort { session(): Promise<Identity|null>; signIn(provider: Provider): Promise<boolean>; signOut(): Promise<void>; token(): Promise<string> }
export interface Proposal {
  id:string; created_at:string; updated_at:string; submitted_by_user_id:string; submitted_by_email:string;
  status:Status; admin_note:string|null; featured_rank:number|null; logo_url:string|null;
  cc_name:string; collaborating_cc:string|null; type:EventType; event_title:string; description:string;
  expected_capacity:number; preferred_venue:string; start_at:string; end_at:string; duration_minutes:number; is_overnight:boolean;
  expected_sponsorship:number; expected_prize_money:number|null; poc_name:string; poc_registration_number:string; poc_contact:string;
  eligibility_first_year:boolean; eligibility_second_year:boolean; eligibility_third_year:boolean; eligibility_fourth_year:boolean;
  details:Record<string,unknown>;
  event_category:string|null; event_subcategory:string|null; chief_guest_judge_details:string|null;
  registration_type:'free'|'paid'|null; registration_fee:number|null; gst_percent:number|null;
  fee_calculation_method:'per_individual'|'per_team'|null; event_format:'individual'|'team'|null;
  min_team_members:number|null; max_team_members:number|null; previously_organized:boolean|null;
  event_open_for:'participants'|'organizers'|'both'|null; tagline:string|null; requester_whatsapp:string|null;
}
export interface AdminProposal extends Proposal {
  duration:{minutes:number;is_overnight:boolean};
  poc:{name:string;registration_number:string;contact:string};
  financials:{sponsorship:number;prize_money:number|null};
}
export interface Pagination { page:number; limit:number; total:number; totalPages:number }
export interface List<T> {pagination:Pagination;data:T[]}
export type AuditAction = 'created'|'updated'|'logo_changed'|'document_changed'|'status_changed'|'logistics_changed'|'featured_changed';
export interface Audit {id:string;proposal_id:string;actor_email:string;action:AuditAction;from_value:unknown;to_value:unknown;created_at:string}
export interface Conflict {id:string;event_title:string;start_at:string;end_at:string}
export interface ListParams {page?:number;limit?:number;search?:string;status?:Status;type?:EventType;club?:string;start_date?:string;is_overnight?:'yes'|'no';sortField?:'date'|'capacity'|'name';sortDirection?:'asc'|'desc'}
export interface StatusUpdate {status:Status;admin_note?:string;force?:true;expected_updated_at?:string}
export interface LogisticsExpected {preferred_venue:string;start_at:string;end_at:string;expected_capacity:number}
export interface LogisticsUpdate {preferred_venue:string;start_at:string;end_at:string;force?:true;expected?:LogisticsExpected}
export type DocumentKind = 'budget'|'event_description';
export interface ProposalDocument {kind:DocumentKind;file_name:string;content_type:string;updated_at:string;url:string}
export interface AccessGrant {email:string;active:boolean;updated_at:string;updated_by:string}
export type AccessUpdateResult = AccessGrant | {email:string;active:boolean}
export interface AccessEvent {id:string;actor_email:string;target_email:string;action:'granted'|'revoked';created_at:string}
export interface AccessOverview {superAdmins:string[];grants:AccessGrant[];history:AccessEvent[]}
export interface AdminApi {
 analytics?(range?:AnalyticsRange,signal?:AbortSignal):Promise<AnalyticsResult>;
 venueOptions?(id:string,signal?:AbortSignal):Promise<VenueOptionsResult>;
 moveVenue?(id:string,body:VenueMoveInput):Promise<VenueBookingSnapshot>;
 venues?(date?:string,signal?:AbortSignal):Promise<VenueRegistryDay>;
 saveVenue?(id:string,body:VenueInput):Promise<Omit<VenueRecord,'availability'>>;
 saveVenueAvailability?(id:string,date:string,windows:VenueWindowInput[],expectedUpdatedAt:string):Promise<VenueRecord>;
 suggestions?(id:string,params:SuggestionParams,signal?:AbortSignal):Promise<SuggestionResult>;
 scheduleDay?(date?:string,signal?:AbortSignal):Promise<ScheduleDay>;
 accessRole?(signal?:AbortSignal):Promise<{isAdmin:boolean;isSuperAdmin:boolean}>;
 accessOverview?(signal?:AbortSignal):Promise<AccessOverview>;
 setAdminAccess?(email:string,active:boolean):Promise<AccessUpdateResult>;
 role(signal?:AbortSignal):Promise<boolean>;
 options(signal?:AbortSignal):Promise<string[]>;
 list(params:ListParams,signal?:AbortSignal):Promise<List<AdminProposal>>;
 proposal(id:string,signal?:AbortSignal):Promise<Proposal>;
 history(id:string,signal?:AbortSignal):Promise<Audit[]>;
 logo(id:string,signal?:AbortSignal):Promise<Blob>;
 documents(id:string,signal?:AbortSignal):Promise<ProposalDocument[]>;
 document(id:string,kind:DocumentKind,signal?:AbortSignal):Promise<Blob>;
 status(id:string,body:StatusUpdate):Promise<Proposal>;
 logistics(id:string,body:LogisticsUpdate):Promise<Proposal>;
 featured(id:string,rank:number|null):Promise<Proposal>;
 reset?():void;
}
export const statusLabels:Record<Status,string>={pending:'Pending review',under_consideration:'Under consideration',approved:'Approved',rejected:'Changes requested'};
export const typeLabels:Record<EventType,string>={tech_competition:'Tech competition',hackathon:'Hackathon',workshop:'Workshop',tech_talk:'Tech talk'};
