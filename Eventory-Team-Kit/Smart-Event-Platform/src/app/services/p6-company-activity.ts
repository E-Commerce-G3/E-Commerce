import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Booking } from '../models/booking';
import type { Order } from '../models/order';
import type { Rental } from '../models/rental';
import type { Product } from '../models/product';
import type { Service } from '../models/service';
import type { Package } from '../models/package';
import type { Venue } from '../models/venue';
import type { Catering } from '../models/catering';
import { BookingsApi } from './bookings-api';
import { OrdersApi } from './orders-api';
import { RentalsApi } from './rentals-api';
import { ProductsApi } from './products-api';
import { ServicesApi } from './services-api';
import { PackagesApi } from './packages-api';
import { VenuesApi } from './venues-api';
import { CateringApi } from './catering-api';

export type SourceResult<T> =
  | { state: 'loaded'; records: T[] }
  | { state: 'error'; message: string };

export interface P6CompanyActivity {
  orders: SourceResult<Order>;
  rentals: SourceResult<Rental>;
  bookings: SourceResult<Booking>;
  products: SourceResult<Product>;
  services: SourceResult<Service>;
  packages: SourceResult<Package>;
  venues: SourceResult<Venue>;
  catering: SourceResult<Catering>;
}

@Injectable({ providedIn: 'root' })
export class P6CompanyActivityApi {
  private readonly ordersApi = inject(OrdersApi);
  private readonly rentalsApi = inject(RentalsApi);
  private readonly bookingsApi = inject(BookingsApi);
  private readonly productsApi = inject(ProductsApi);
  private readonly servicesApi = inject(ServicesApi);
  private readonly packagesApi = inject(PackagesApi);
  private readonly venuesApi = inject(VenuesApi);
  private readonly cateringApi = inject(CateringApi);

  loadCompany(companyId: string): Promise<P6CompanyActivity> {
    if (!companyId.trim()) throw new Error('A verified company ID is required.');
    return Promise.all([
      settle(() => firstValueFrom(this.ordersApi.listByCompany(companyId))),
      settle(() => firstValueFrom(this.rentalsApi.listByCompany(companyId))),
      settle(() => this.bookingsApi.list({ providerId: companyId })),
      settle(() => firstValueFrom(this.productsApi.list({ companyId }))),
      settle(() => firstValueFrom(this.servicesApi.list({ companyId }))),
      settle(() => firstValueFrom(this.packagesApi.list({ companyId }))),
      settle(() => firstValueFrom(this.venuesApi.list({ companyId }))),
      settle(() => firstValueFrom(this.cateringApi.list({ companyId }))),
    ]).then(([orders, rentals, bookings, products, services, packages, venues, catering]) => ({
      orders, rentals, bookings, products, services, packages, venues, catering,
    }));
  }
}

export async function settle<T>(operation: () => Promise<T[]>): Promise<SourceResult<T>> {
  try {
    const records = await operation();
    return Array.isArray(records)
      ? { state: 'loaded', records }
      : { state: 'error', message: 'The API did not return a list.' };
  } catch (error) {
    return { state: 'error', message: error instanceof Error ? error.message : 'The request failed.' };
  }
}
