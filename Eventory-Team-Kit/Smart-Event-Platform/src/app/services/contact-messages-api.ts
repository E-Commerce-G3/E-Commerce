import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, defer, type Observable, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import type { ContactMessage } from '../models/contact-message';

@Injectable({ providedIn: 'root' })
export class ContactMessageService {
  private readonly baseUrl = environment.api.admin.trim().replace(/\/+$/, '');

  constructor(private readonly http: HttpClient) {}

  getContactMessages(): Observable<ContactMessage[]> {
    return this.request('load contact messages', () =>
      this.http.get<ContactMessage[]>(`${this.baseUrl}/contactMessages`),
    );
  }

  addContactMessage(message: Omit<ContactMessage, 'id'>): Observable<ContactMessage> {
    return this.request('add a contact message', () =>
      this.http.post<ContactMessage>(`${this.baseUrl}/contactMessages`, message),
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
