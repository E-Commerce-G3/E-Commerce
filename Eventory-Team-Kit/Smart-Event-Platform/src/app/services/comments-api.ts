// Engagement API — `comments` resource. Owner: P4 Saif (SAI-01). Used by Product Details (page 07).
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { NewProductComment, ProductComment } from '../models/comment';
import { emptyListOn404, exactMatches, filterParams, notConfigured, resourceUrl } from './mockapi';

@Injectable({ providedIn: 'root' })
export class CommentsApi {
  private readonly http = inject(HttpClient);
  private readonly url = resourceUrl(environment.api.engagement, 'comments');

  /** All comments and replies on one product. */
  listForProduct(productId: string): Observable<ProductComment[]> {
    if (!this.url) return notConfigured('engagement');
    return this.http
      .get<ProductComment[]>(this.url, { params: filterParams({ productId }) })
      .pipe(
        emptyListOn404<ProductComment>(),
        map((comments) => exactMatches(comments, { productId })),
      );
  }

  create(comment: NewProductComment): Observable<ProductComment> {
    if (!this.url) return notConfigured('engagement');
    return this.http.post<ProductComment>(this.url, comment);
  }

  /** Used for edits and for reactions (shape of `reactions` is a team decision). */
  update(id: string, changes: Partial<NewProductComment>): Observable<ProductComment> {
    if (!this.url) return notConfigured('engagement');
    return this.http.put<ProductComment>(`${this.url}/${encodeURIComponent(id)}`, changes);
  }

  delete(id: string): Observable<ProductComment> {
    if (!this.url) return notConfigured('engagement');
    return this.http.delete<ProductComment>(`${this.url}/${encodeURIComponent(id)}`);
  }
}
