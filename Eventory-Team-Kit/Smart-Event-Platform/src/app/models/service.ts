export interface Service {
  id: string;
  companyId: string;
  name: string;
  categoryId: string;
  description: string;
  images: string[];
  price: number;
  location: string | string[];
  availableDates: string[];
  /** Optional (2026-12-09, brief 3.2): what the service covers and excludes. */
  scope?: string;
}
