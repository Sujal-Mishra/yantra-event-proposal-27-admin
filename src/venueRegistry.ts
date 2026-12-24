export interface VenueWindowInput { start_at: string; end_at: string }
export interface VenueWindow extends VenueWindowInput { id: string }
export interface VenueInput {
  name: string; building: string; capacity: number; equipment: string[];
  active: boolean; expected_updated_at?: string;
}
export interface VenueRecord extends Omit<VenueInput, 'expected_updated_at'> {
  id: string; created_at: string; updated_at: string; availability: VenueWindow[];
}
export interface VenueRegistryDay { date: string; venues: VenueRecord[] }
