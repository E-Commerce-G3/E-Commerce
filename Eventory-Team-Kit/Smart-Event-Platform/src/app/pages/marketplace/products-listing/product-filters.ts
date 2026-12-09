import { Product } from '../../../models/product';
import type { InventoryBalance } from '../../../services/inventory-stock';
import { availabilityProblem, availabilityWindow, isSwitchedOn } from '../../../services/product-availability';
import { todayIso } from '../../../services/rental-rules';

export interface ListingProduct extends Product {
  companyName: string;
  location: string;
  rating: number | null;
  available: boolean;
}

export interface Filters {
  categoryId: string;
  companyId: string;
  location: string;
  offer: '' | 'sale' | 'rent';
  minPrice: number | null;
  maxPrice: number | null;
  minRating: number;
}

export function productListingAvailability(product: Product, balance?: InventoryBalance) {
  const window = availabilityWindow(product);
  const today = todayIso();
  const sale = product.offerType !== 'rent' && (balance?.saleAvailable ?? 0) > 0 &&
    !availabilityProblem(window, today);
  const rental = product.offerType !== 'sale' && (balance?.available ?? 0) > 0 &&
    (!window.until || window.until >= today);
  return { available: isSwitchedOn(product) && (sale || rental) };
}

export const NO_FILTERS: Filters = {
  categoryId: '',
  companyId: '',
  location: '',
  offer: '',
  minPrice: null,
  maxPrice: null,
  minRating: 0,
};

export function badPriceRange({ minPrice, maxPrice }: Filters): boolean {
  return (
    (minPrice !== null && minPrice < 0) ||
    (maxPrice !== null && maxPrice < 0) ||
    (minPrice !== null && maxPrice !== null && minPrice > maxPrice)
  );
}

/** The prices a customer can pay for this product: sale price and/or daily rental price. */
function prices(p: Product, offer: Filters['offer']): number[] {
  const list: number[] = [];
  if (p.offerType !== 'rent' && offer !== 'rent') list.push(Number(p.salePrice));
  if (p.offerType !== 'sale' && offer !== 'sale') list.push(Number(p.dailyRentalPrice));
  return list;
}

export function applyFilters(products: ListingProduct[], f: Filters): ListingProduct[] {
  const priced = !badPriceRange(f) && (f.minPrice !== null || f.maxPrice !== null);
  return products.filter(
    (p) =>
      (!f.categoryId || p.categoryId === f.categoryId) &&
      (!f.companyId || p.companyId === f.companyId) &&
      (!f.location || p.location === f.location) &&
      (!f.offer || p.offerType === f.offer || p.offerType === 'both') &&
      (!f.minRating || (p.rating ?? 0) >= f.minRating) &&
      (!priced ||
        prices(p, f.offer).some(
          (price) => price >= (f.minPrice ?? 0) && price <= (f.maxPrice ?? Infinity),
        )),
  );
}
