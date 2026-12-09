import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, defer, type Observable, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import type { Category } from '../models/category';

@Injectable({ providedIn: 'root' })
export class CategoryService {
  private readonly baseUrl = environment.api.admin.trim().replace(/\/+$/, '');

  constructor(private readonly http: HttpClient) {}

  getCategories(): Observable<Category[]> {
    return this.request('load categories', () =>
      this.http.get<Category[]>(`${this.baseUrl}/categories`),
    );
  }

  getCategoryById(id: string): Observable<Category> {
    return this.request('load a category', () =>
      this.http.get<Category>(`${this.baseUrl}/categories/${encodeURIComponent(id)}`),
    );
  }

  addCategory(category: Omit<Category, 'id'>): Observable<Category> {
    return this.request('add a category', () =>
      this.http.post<Category>(`${this.baseUrl}/categories`, category),
    );
  }

  updateCategory(id: string, category: Omit<Category, 'id'>): Observable<Category> {
    return this.request('update a category', () =>
      this.http.put<Category>(`${this.baseUrl}/categories/${encodeURIComponent(id)}`, category),
    );
  }

  deleteCategory(id: string): Observable<void> {
    return this.request('delete a category', () =>
      this.http.delete<void>(`${this.baseUrl}/categories/${encodeURIComponent(id)}`),
    );
  }

  private request<T>(operation: string, send: () => Observable<T>): Observable<T> {
    if (!this.baseUrl) {
      return throwError(() => new Error('Administration API is not configured.'));
    }

    return defer(send).pipe(
      catchError((error: unknown) => {
        console.error(`[Administration API] Failed to ${operation}.`, error);
        return throwError(() => error);
      }),
    );
  }
}
