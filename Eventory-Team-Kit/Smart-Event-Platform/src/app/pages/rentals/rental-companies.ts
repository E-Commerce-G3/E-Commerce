// Rental view of Amani's `companies` (owner P6). Owner of this adapter: P2 Ghaith.
// Read-only: it never writes companies. Amani's notes (2026-12-08):
//  - `id` is the company id used as `companyId`/`providerId`; `userId` is the owner's Firebase uid;
//    `status` is listing visibility (visible | hidden).
//  - `contactInfo` and `gallery` are stored as JSON strings, so they are parsed here safely.
// Saif's test products and the existing rentals still use `test-company-*` ids, and the demo
// companies have placeholder `userId`s; until the team agrees on shared test ids (tasks/ghaith.md,
// GHA-10), unknown ids show as "Company <id>" and the company pages show no linked company.
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, firstValueFrom, map, of, shareReplay } from 'rxjs';
import { environment } from '../../../environments/environment';
import { emptyListOn404, notConfigured, resourceUrl } from '../../services/mockapi';
import { RentalCustomers } from './rental-customer';

/** What the rental pages show about a company. */
export interface RentalCompany {
  id: string;
  /** Firebase uid of the company account; empty for the stand-ins. */
  userId: string;
  name: string;
  /** City or full location, as Amani stores it. */
  location: string;
  email: string;
  phone: string;
}

/** Parses a JSON string (or passes an object through); bad values become null. */
function parseJson(value: unknown): unknown {
  if (typeof value !== 'string') return value ?? null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function toCompany(record: Record<string, unknown>): RentalCompany {
  const contact = parseJson(record['contactInfo']);
  const info = contact && typeof contact === 'object' ? (contact as Record<string, unknown>) : {};
  const id = String(record['id'] ?? '');
  return {
    id,
    userId: text(record['userId']),
    name: text(record['name']) || `Company ${id}`,
    location: text(record['location']),
    email: text(info['email']),
    phone: text(info['phone']),
  };
}

@Injectable({ providedIn: 'root' })
export class RentalCompanies {
  private readonly http = inject(HttpClient);
  private readonly customers = inject(RentalCustomers);

  /** Every company by id, loaded once per visit; empty if the API fails. */
  private readonly all$: Observable<Record<string, RentalCompany>> = this.load().pipe(
    catchError(() => of({})),
    shareReplay(1),
  );

  byId(): Observable<Record<string, RentalCompany>> {
    return this.all$;
  }

  get(id: string): Observable<RentalCompany | null> {
    return this.all$.pipe(map((all) => all[id] ?? null));
  }

  /**
   * The company id of the signed-in account (`companies.userId` = Firebase uid, hidden ones too),
   * or null when no company record belongs to it.
   */
  async currentId(): Promise<string | null> {
    const uid = await this.customers.currentUid();
    if (!uid) return null;
    const all = await firstValueFrom(this.all$);
    return Object.values(all).find((c) => c.userId === uid)?.id ?? null;
  }

  private load(): Observable<Record<string, RentalCompany>> {
    const url = resourceUrl(environment.api.companies, 'companies');
    if (!url) return notConfigured('companies');
    return this.http.get<Record<string, unknown>[]>(url).pipe(
      emptyListOn404(),
      map((records) => Object.fromEntries(records.map(toCompany).map((c) => [c.id, c]))),
    );
  }
}

/** Display name for a company id, with a generic label for unknown ids. */
export function nameOf(companies: Record<string, RentalCompany>, id: string): string {
  return companies[id]?.name ?? `Company ${id}`;
}
