export interface Catering {
  id: string;
  companyId: string;
  name: string;
  menu: unknown[] | Record<string, unknown>;
  pricePerPerson: number;
  minimumOrder: number;
  images: string[];
  availableDates: string[];
}
