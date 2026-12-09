export interface Catering {
  id: string;
  companyId: string;
  name: string;
  menu: unknown[] | Record<string, unknown>;
  pricePerPerson: number;
  minimumOrder: number;
  images: string[];
  availableDates: string[];
  /** Delivery areas, comma-separated (e.g. "Amman, Zarqa"). Optional, added 2026-12-09. */
  location?: string;
}
