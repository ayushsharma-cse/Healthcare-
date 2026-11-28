export type ViewMode = 'list' | 'map';

export interface UserCoordinates {
  lat: number;
  lng: number;
}

export interface HospitalCardData {
  id: string;
  name: string;
  address: string;
  city: string;
  phone?: string | null;
  latitude: number | null;
  longitude: number | null;
  distance?: number | null;
  emergencyServices?: boolean;
  isGovernment?: boolean;
  specialties?: string[];
}
