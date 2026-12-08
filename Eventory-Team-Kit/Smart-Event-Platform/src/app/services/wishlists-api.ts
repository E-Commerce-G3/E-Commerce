// Engagement API — `wishlists` resource. Owner: P4 Saif (SAI-01). Reused by Lujain's detail pages.
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, of, switchMap } from 'rxjs';
import { environment } from '../../environments/environment';
import { NewWishlistItem, WishlistItem } from '../models/wishlist';
import { emptyListOn404, exactMatches, filterParams, notConfigured, resourceUrl } from './mockapi';

@Injectable({ providedIn: 'root' })
export class WishlistsApi {
  private readonly http = inject(HttpClient);
  private readonly url = resourceUrl(environment.api.engagement, 'wishlists');

  /** Saved items of one customer (Firebase uid). */
  listForCustomer(customerId: string): Observable<WishlistItem[]> {
    return this.query({ customerId });
  }

  /** The customer's entry for one item, or null when it is not saved. */
  find(customerId: string, itemId: string, itemType: string): Observable<WishlistItem | null> {
    return this.query({ customerId, itemId, itemType }).pipe(map((items) => items[0] ?? null));
  }

  /** Saves an item; returns the existing entry instead of creating a duplicate. */
  add(item: NewWishlistItem): Observable<WishlistItem> {
    if (!this.url) return notConfigured('engagement');
    const url = this.url;
    return this.find(item.customerId, item.itemId, item.itemType).pipe(
      switchMap((existing) => (existing ? of(existing) : this.http.post<WishlistItem>(url, item))),
    );
  }

  remove(id: string): Observable<WishlistItem> {
    if (!this.url) return notConfigured('engagement');
    return this.http.delete<WishlistItem>(`${this.url}/${encodeURIComponent(id)}`);
  }

  private query(filter: Partial<WishlistItem>): Observable<WishlistItem[]> {
    if (!this.url) return notConfigured('engagement');
    return this.http
      .get<WishlistItem[]>(this.url, { params: filterParams(filter) })
      .pipe(
        emptyListOn404<WishlistItem>(),
        map((items) => exactMatches(items, filter)),
      );
  }
}
