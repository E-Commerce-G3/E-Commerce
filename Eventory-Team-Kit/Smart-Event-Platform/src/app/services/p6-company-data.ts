import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, defer, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { filterRecordsByCompanyId } from './p6-company-data-utils';
import { withCustomerPrices } from './delivery-pricing';
import { VenuesApi } from './venues-api';
import { CateringApi } from './catering-api';
import type { Venue } from '../models/venue';
import type { Catering } from '../models/catering';

export interface P6CompanyRecord {
  id: string;
  companyId: string;
}

export interface P6ProductRecord extends P6CompanyRecord {
  name: string;
  images: string[];
  description: string;
  offerType: string;
  salePrice: number;
  dailyRentalPrice: number;
  weeklyRentalPrice: number;
}

export interface P6ServiceRecord extends P6CompanyRecord {
  name: string;
  description: string;
  images: string[];
  price: number;
  location: string;
}

export interface P6PackageRecord extends P6CompanyRecord {
  name: string;
  description: string;
  items: unknown[];
  price: number;
}

export interface P6ReviewRecord {
  id: string;
  customerId: string;
  targetId: string;
  targetType: string;
  rating: number;
  review: string;
}

export interface P6RentalRecord extends P6CompanyRecord {
  productId: string;
  status: string;
  quantity: number;
  totalPrice: number;
  startDate: string;
  endDate: string;
}

export interface P6OrderRecord {
  id: string;
  createdAt: string;
  customerId: string;
  items: unknown[];
  totalPrice: number;
  status: string;
}

export interface P6UserProfileRecord {
  id: string;
  firebaseUid: string;
  name: string;
  email: string;
  phone: string;
  addresses: unknown[];
}

/** Read-only adapters for verified team resources consumed by P6 pages. */
@Injectable({ providedIn: 'root' })
export class P6CompanyDataApi {
  private readonly http = inject(HttpClient);
  private readonly venuesApi = inject(VenuesApi);
  private readonly cateringApi = inject(CateringApi);

  /** Products at customer prices (+15% delivery share, integration 2026-12-09). */
  getProducts(): Observable<P6ProductRecord[]> {
    return this.readResource<P6ProductRecord>(environment.api.products, 'products').pipe(
      map((products) => products.map(withCustomerPrices)),
    );
  }

  getReviews(): Observable<P6ReviewRecord[]> {
    return this.readResource(environment.api.products, 'reviews');
  }

  getReviewsByCustomerId(customerId: string): Observable<P6ReviewRecord[]> {
    return defer(() => {
      const params = new HttpParams().set('customerId', customerId);
      return this.http.get<P6ReviewRecord[]>(this.resourceUrl(environment.api.products, 'reviews'), { params });
    });
  }

  getServices(): Observable<P6ServiceRecord[]> {
    return this.readResource(environment.api.services, 'services');
  }

  getPackages(): Observable<P6PackageRecord[]> {
    return this.readResource(environment.api.services, 'packages');
  }

  getVenues(): Observable<Venue[]> {
    return this.venuesApi.list();
  }

  getCatering(): Observable<Catering[]> {
    return this.cateringApi.list();
  }

  getRentals(): Observable<P6RentalRecord[]> {
    return this.readResource(environment.api.rentals, 'rentals');
  }

  getOrders(): Observable<P6OrderRecord[]> {
    return this.readResource(environment.api.commerce, 'orders');
  }

  getUserProfilesByFirebaseUid(firebaseUid: string): Observable<P6UserProfileRecord[]> {
    return defer(() => {
      const params = new HttpParams().set('firebaseUid', firebaseUid);
      return this.http.get<P6UserProfileRecord[]>(this.resourceUrl(environment.api.auth, 'users'), { params });
    });
  }

  private readResource<T>(baseUrl: string, resource: string): Observable<T[]> {
    return defer(() => this.http.get<T[]>(this.resourceUrl(baseUrl, resource)));
  }

  private resourceUrl(baseUrl: string, resource: string): string {
    const base = baseUrl.trim().replace(/\/+$/, '');
    if (!base) throw new Error(`The API base URL for ${resource} is not configured.`);
    return `${base}/${resource}`;
  }
}
