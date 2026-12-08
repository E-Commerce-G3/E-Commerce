export interface Package {
  id: string;
  companyId: string;
  name: string;
  description: string;
  items: unknown[];
  price: number;
}
