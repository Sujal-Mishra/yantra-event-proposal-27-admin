export interface SuggestionParams {
  date?: string;
  days?: number;
  limit?: number;
}

export interface ScheduleSuggestion {
  venue_id: string;
  venue_name: string;
  building: string;
  capacity: number;
  equipment?: string[];
  start_at: string;
  end_at: string;
  shift_minutes: number;
  reasons: string[];
}

export interface SuggestionResult {
  date: string;
  days: number;
  duration_minutes: number;
  suggestions: ScheduleSuggestion[];
}
