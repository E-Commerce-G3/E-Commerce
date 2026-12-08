// Products API — `reviews` resource. Owner: P4 Saif (SAI-01). Reused by Lujain and Amani (My Reviews).
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { NewReview, Review, ReviewFilter } from '../models/review';
import { emptyListOn404, exactMatches, filterParams, notConfigured, resourceUrl } from './mockapi';

@Injectable({ providedIn: 'root' })
export class ReviewsApi {
  private readonly http = inject(HttpClient);
  private readonly url = resourceUrl(environment.api.products, 'reviews');

  /** Reviews filtered by target (targetId + targetType) and/or customer. */
  list(filter: ReviewFilter = {}): Observable<Review[]> {
    if (!this.url) return notConfigured('products');
    return this.http
      .get<Review[]>(this.url, { params: filterParams(filter) })
      .pipe(
        emptyListOn404<Review>(),
        map((reviews) => exactMatches(reviews, filter)),
      );
  }

  get(id: string): Observable<Review> {
    if (!this.url) return notConfigured('products');
    return this.http.get<Review>(`${this.url}/${encodeURIComponent(id)}`);
  }

  create(review: NewReview): Observable<Review> {
    if (!this.url) return notConfigured('products');
    return this.http.post<Review>(this.url, review);
  }

  update(id: string, changes: Partial<NewReview>): Observable<Review> {
    if (!this.url) return notConfigured('products');
    return this.http.put<Review>(`${this.url}/${encodeURIComponent(id)}`, changes);
  }

  delete(id: string): Observable<Review> {
    if (!this.url) return notConfigured('products');
    return this.http.delete<Review>(`${this.url}/${encodeURIComponent(id)}`);
  }
}

/** Average rating of a list of reviews, or null when there are none. */
export function averageRating(reviews: readonly Review[]): number | null {
  if (reviews.length === 0) return null;
  return reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length;
}
