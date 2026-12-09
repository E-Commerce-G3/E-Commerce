import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, firstValueFrom, of, throwError } from 'rxjs';
import type { Company } from '../models/company';
import { CompaniesApi } from './companies-api';
import { environment } from '../../environments/environment';
import type { Booking, BookingType } from '../models/booking';

export interface CatalogItem {
  id: string;
  companyId: string;
  name: string;
  description?: string;
  location?: unknown;
  price?: number;
  pricePerPerson?: number;
  capacity?: number;
  minimumOrder?: number;
  availableDates?: unknown;
  menu?: unknown;
  terms?: string;
}

export const CATALOG_RESOURCES = ['products', 'services', 'venues', 'catering', 'packages'] as const;
export type CatalogResource = (typeof CATALOG_RESOURCES)[number];

export const BOOKING_CATALOG: Record<BookingType, CatalogResource> = {
  service: 'services',
  venue: 'venues',
  catering: 'catering',
};

interface CompanyReference {
  id: string;
  userId: string;
  name: string;
}

export interface LinkedTransaction {
  id: string;
  customerId: string;
  eventId: string;
  status: string;
  totalPrice: number;
  productId?: string;
  startDate?: string;
  endDate?: string;
}

@Injectable({ providedIn: 'root' })
export class BookingCatalog {
  // Companies are read through Amani's CompaniesApi (the only source of companies).
  private readonly companiesApi = inject(CompaniesApi);

  configured(resource: CatalogResource): boolean {
    return Boolean(this.catalogBase(resource));
  }

  item(resource: CatalogResource, id: string): Promise<CatalogItem | null> {
    return this.read<CatalogItem>(this.catalogBase(resource), resource, id);
  }

  async packages(companyId: string): Promise<CatalogItem[]> {
    const records = await this.list<CatalogItem>(environment.api.services, 'packages', { companyId });
    return records ?? [];
  }

  async company(id: string): Promise<CompanyReference | null> {
    if (!environment.api.companies) return null;
    return (await firstValueFrom(this.companiesApi.getCompanyById(id))) ?? null;
  }

  async provider(userId: string): Promise<CompanyReference | null> {
    if (!environment.api.companies) return null;
    const all = await firstValueFrom(this.companiesApi.getCompaniesByUserId(userId).pipe(
      // MockAPI answers 404 when the filter matches nothing.
      catchError((error: unknown) => error instanceof HttpErrorResponse && error.status === 404
        ? of([] as Company[]) : throwError(() => error)),
    ));
    const records = all.filter((record) => record.userId === userId);
    if (records.length > 1) {
      throw new Error('This account has multiple company profiles. Ask the team to resolve them.');
    }
    return records[0] ?? null;
  }

  async labels(bookings: readonly Booking[]): Promise<Record<string, string>> {
    const items = new Map(bookings.map((booking) => [
      `${booking.bookingType}:${booking.itemId}`, booking,
    ]));
    const entries = await Promise.all([...items].map(async ([key, booking]) => {
      try {
        const resource = BOOKING_CATALOG[booking.bookingType];
        const item = resource ? await this.item(resource, booking.itemId) : null;
        return [key, item?.name ?? ''] as const;
      } catch {
        return [key, ''] as const;
      }
    }));
    return Object.fromEntries(entries);
  }

  search(resource: CatalogResource, name: string): Promise<CatalogItem[] | null> {
    return this.list<CatalogItem>(this.catalogBase(resource), resource, { name }, false);
  }

  transactions(resource: 'orders' | 'rentals', eventId: string, customerId: string): Promise<LinkedTransaction[] | null> {
    const base = resource === 'orders' ? environment.api.commerce : environment.api.rentals;
    return this.list<LinkedTransaction>(base, resource, { eventId, customerId });
  }

  private catalogBase(resource: CatalogResource): string {
    switch (resource) {
      case 'services':
      case 'packages':
        return environment.api.services;
      case 'venues':
      case 'catering':
        return environment.api.venuesCatering;
      case 'products':
        return environment.api.products;
    }
  }

  private async read<T>(base: string, resource: string, id: string): Promise<T | null> {
    const endpoint = this.endpoint(base, resource, id);
    if (!endpoint) {
      return null;
    }
    return this.get<T>(endpoint);
  }

  private async list<T extends object>(
    base: string, resource: string, filters: Record<string, string>, exact = true,
  ): Promise<T[] | null> {
    const endpoint = this.endpoint(base, resource);
    if (!endpoint) {
      return null;
    }
    const entries = Object.entries(filters);
    for (const [key, value] of entries) {
      endpoint.searchParams.set(key, value);
    }
    const records = await this.get<T[]>(endpoint) ?? [];
    if (!Array.isArray(records)) {
      throw new Error(`${resource} API did not return a list.`);
    }
    return records.filter((row) => entries.every(([key, value]) => {
      const actual = (row as Record<string, unknown>)[key];
      return exact ? actual === value : typeof actual === 'string' && actual.toLowerCase().includes(value.toLowerCase());
    }));
  }

  private endpoint(base: string, resource: string, id?: string): URL | null {
    const root = base.trim().replace(/\/+$/, '');
    if (!root || (id !== undefined && !id.trim())) {
      return null;
    }
    return new URL(`${root}/${resource}${id === undefined ? '' : `/${encodeURIComponent(id)}`}`);
  }

  private async get<T>(endpoint: URL): Promise<T | null> {
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(8000) });
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      throw new Error(`Catalog request failed (HTTP ${response.status}).`);
    }
    return response.json();
  }
}
