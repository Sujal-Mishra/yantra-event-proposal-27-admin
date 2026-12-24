import type {Status} from './contracts';
export type AnalyticsStatusCounts=Record<Status,number>;
export interface AnalyticsGroup {
  label:string;total:number;statuses:AnalyticsStatusCounts;expected_attendance:number;
}
export interface AnalyticsDay extends Omit<AnalyticsGroup,'label'>{date:string}
export interface VenueUtilization {
  venue_id:string|null;name:string;building:string|null;capacity:number|null;
  registered:boolean;active:boolean|null;approved_bookings:number;expected_attendance:number;
  available_minutes:number;booked_minutes:number;utilized_minutes:number;
  outside_availability_minutes:number;overlap_excess_minutes:number;utilization_percent:number|null;
}
export interface AnalyticsResult {
  range:{from:string;to:string;days:number;time_zone:string};
  summary:{total_proposals:number;statuses:AnalyticsStatusCounts;expected_attendance:number;
    registered_venues:number;configured_venues:number;venues_without_configured_hours_with_bookings:number;
    available_minutes:number;utilized_minutes:number;outside_availability_minutes:number;utilization_percent:number|null};
  by_club:AnalyticsGroup[];by_category:AnalyticsGroup[];by_type:AnalyticsGroup[];by_day:AnalyticsDay[];venues:VenueUtilization[];
}
export type AnalyticsRange={from:string;to:string};
export function validAnalyticsRange(range:AnalyticsRange){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(range.from)||!/^\d{4}-\d{2}-\d{2}$/.test(range.to))return false;
  const start=Date.parse(range.from+'T00:00:00Z'),end=Date.parse(range.to+'T00:00:00Z');
  return Number.isFinite(start)&&Number.isFinite(end)&&end>=start&&end-start<31*86400000;
}
