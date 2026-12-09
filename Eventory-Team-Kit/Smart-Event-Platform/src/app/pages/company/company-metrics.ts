// Company dashboard (41) and financial reports (49), P6 Amani: one loader so both pages count the same
// records. Everything is scoped to the signed-in owner's companies.id from CurrentCompany; nothing
// falls back to another company. Integration 2026-12-09.
//
// Revenue definitions:
// - Sales: orders in confirmed, shipped, delivered or completed status (commerce-reporting.ts).
// - Rentals: approved, delivered, returned and returned-early rentals. Pending, rejected and
//   cancelled rentals count zero.
// - Bookings: approved and completed bookings.
// - Sales and rentals count merchandise and rental charges. Legacy customer totals use the
//   previous delivery-inclusive price calculation.
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Booking } from '../../models/booking';
import type { Company } from '../../models/company';
import type { Order } from '../../models/order';
import type { Product } from '../../models/product';
import type { Rental } from '../../models/rental';
import type { Service } from '../../models/service';
import { BookingsApi } from '../../services/bookings-api';
import { isCommittedOrder } from '../../services/commerce-reporting';
import { companyShareOn } from '../../services/delivery-pricing';
import { OrdersApi } from '../../services/orders-api';
import { ProductsApi } from '../../services/products-api';
import { RentalsApi } from '../../services/rentals-api';
import { ServicesApi } from '../../services/services-api';
import { CurrentCompany } from '../../shared/current-company';

export type SourceResult<T> = { ok: true; records: T[] } | { ok: false };

export interface CompanyData {
  company: Company;
  orders: SourceResult<Order>;
  rentals: SourceResult<Rental>;
  bookings: SourceResult<Booking>;
  products: SourceResult<Product>;
  services: SourceResult<Service>;
}

export interface Period {
  start: string;
  end: string;
}

const earningRentals = ['approved', 'delivered', 'returned', 'returnedEarly'];
const earningBookings = ['approved', 'completed'];

export function inPeriod(date: string | undefined, period: Period | null): boolean {
  if (!period) return true;
  const day = (date ?? '').slice(0, 10);
  return !!day && day >= period.start && day <= period.end;
}

const toFils = (value: unknown) => (Number.isFinite(Number(value)) ? Math.round(Number(value) * 1000) : 0);

export function salesTotal(orders: readonly Order[], period: Period | null): number {
  return orders.filter((o) => isCommittedOrder(o) && inPeriod(o.createdAt, period)).reduce((s, o) => s + (o.delivery ? toFils(o.delivery.subtotal) : toFils(companyShareOn(Number(o.totalPrice) || 0, o.createdAt))), 0) / 1000;
}

export function rentalTotal(rentals: readonly Rental[], period: Period | null): number {
  return rentals.filter((r) => earningRentals.includes(r.status) && inPeriod(r.startDate, period)).reduce((s, r) => s + (r.delivery ? toFils(r.totalPrice) - toFils(r.delivery.fee) : toFils(companyShareOn(Number(r.totalPrice) || 0, r.startDate))), 0) / 1000;
}

export function deliveryFees(orders: readonly Order[], rentals: readonly Rental[], period: Period | null): number {
  const sales = orders.filter(order => isCommittedOrder(order) && inPeriod(order.createdAt, period));
  const hires = rentals.filter(rental => earningRentals.includes(rental.status) && inPeriod(rental.startDate, period));
  return [...sales, ...hires].reduce((sum, record) => sum + toFils(record.delivery?.fee), 0) / 1000;
}

export function bookingTotal(bookings: readonly Booking[], period: Period | null): number {
  return bookings.filter((b) => earningBookings.includes(b.status) && inPeriod(b.date, period)).reduce((s, b) => s + toFils(b.price), 0) / 1000;
}

@Injectable({ providedIn: 'root' })
export class CompanyMetrics {
  private readonly currentCompany = inject(CurrentCompany);
  private readonly ordersApi = inject(OrdersApi);
  private readonly rentalsApi = inject(RentalsApi);
  private readonly bookingsApi = inject(BookingsApi);
  private readonly productsApi = inject(ProductsApi);
  private readonly servicesApi = inject(ServicesApi);

  /** Null when the signed-in account has no single company record. Each source can fail alone. */
  async load(): Promise<CompanyData | null> {
    const company = await this.currentCompany.company();
    if (!company) return null;
    const id = company.id;
    const settle = async <T>(request: Promise<T[]>, own: (record: T) => boolean): Promise<SourceResult<T>> => {
      try {
        return { ok: true, records: (await request).filter(own) };
      } catch {
        return { ok: false };
      }
    };
    const [orders, rentals, bookings, products, services] = await Promise.all([
      settle(firstValueFrom(this.ordersApi.listByCompany(id)), () => true),
      settle(firstValueFrom(this.rentalsApi.listByCompany(id)), (r: Rental) => r.companyId === id),
      settle(this.bookingsApi.list({ providerId: id }), (b: Booking) => b.providerId === id),
      settle(firstValueFrom(this.productsApi.list({ companyId: id })), (p: Product) => p.companyId === id),
      settle(firstValueFrom(this.servicesApi.list({ companyId: id })), (s: Service) => s.companyId === id),
    ]);
    return { company, orders, rentals, bookings, products, services };
  }
}
