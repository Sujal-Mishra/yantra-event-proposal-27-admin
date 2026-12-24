export interface VenueBookingSnapshot {
  id:string;
  event_title:string;
  preferred_venue:string;
  start_at:string;
  end_at:string;
  expected_capacity:number;
}
export interface VenueOption {
  venue_id:string;
  venue_name:string;
  building:string;
  capacity:number;
  equipment:string[];
  spare_capacity:number;
}
export interface VenueOptionsResult {
  booking:VenueBookingSnapshot;
  options:VenueOption[];
}
export type VenueMoveInput = {
  venue_id:string;
  expected:Pick<VenueBookingSnapshot,'preferred_venue'|'start_at'|'end_at'|'expected_capacity'>;
};
export function sameBooking(a:VenueBookingSnapshot,b:VenueBookingSnapshot) {
  return a.id===b.id&&a.preferred_venue===b.preferred_venue&&
    Date.parse(a.start_at)===Date.parse(b.start_at)&&Date.parse(a.end_at)===Date.parse(b.end_at)&&
    a.expected_capacity===b.expected_capacity;
}
