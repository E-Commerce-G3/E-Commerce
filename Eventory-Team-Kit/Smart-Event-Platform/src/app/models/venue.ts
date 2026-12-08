export interface Venue {
  id: string;
  companyId: string;
  name: string;
  location: string | Record<string, unknown>;
  capacity: number;
  amenities: string[];
  price: number;
  images: string[];
  availableDates: string[];
  terms: string;
  description?: string;
  eventTypes?: string[];
  services?: string[];
  equipment?: string[];
}
