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
}
