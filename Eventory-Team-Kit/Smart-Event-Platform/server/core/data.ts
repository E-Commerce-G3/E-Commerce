// Read-only access to the team's MockAPI projects, using the same URLs as the Angular app
// (src/environments/environment.ts). Writes are not done here: the browser performs them through
// each owner's Angular service, so the owners' validation still applies.
import { environment } from '../../src/environments/environment.ts';
import { withCustomerPrices } from '../../src/app/services/delivery-pricing.ts';

type ApiKey = keyof typeof environment.api;

const cache = new Map<string, { at: number; data: unknown[] }>();
const TTL_MS = 30_000;

function baseUrl(key: ApiKey): string {
  return String(environment.api[key] ?? '').trim().replace(/\/+$/, '');
}

/** Lists a resource. MockAPI answers 404 for an empty list; that becomes []. Cached for 30 s. */
export async function listResource<T = Record<string, any>>(key: ApiKey, resource: string): Promise<T[]> {
  const base = baseUrl(key);
  if (!base) return [];
  const url = base.endsWith(`/${resource}`) ? base : `${base}/${resource}`;
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data as T[];
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`${resource} API answered HTTP ${response.status}`);
  const data = await response.json();
  const list = Array.isArray(data) ? data : [];
  cache.set(url, { at: Date.now(), data: list });
  return list as T[];
}

export async function getRecord<T = Record<string, any>>(key: ApiKey, resource: string, id: string): Promise<T | null> {
  const all = await listResource<T & { id: string }>(key, resource);
  return all.find((r) => String(r.id) === String(id)) ?? null;
}

export function clearCache(): void {
  cache.clear();
}

// ---- Typed shortcuts for the resources the AI features read ----

export const products = () => listResource('products', 'products');
/** Products at customer prices: the company's price + the delivery partner's 15% (integration 2026-12-09). */
export const customerProducts = async () => (await products()).map((p: any) => withCustomerPrices(p));
export const reviews = () => listResource('products', 'reviews');
export const rentals = () => listResource('rentals', 'rentals');
export const companies = () => listResource('companies', 'companies');
export const services = () => listResource('services', 'services');
export const packages = () => listResource('services', 'packages');
export const venues = () => listResource('venuesCatering', 'venues');
export const catering = () => listResource('venuesCatering', 'catering');
export const categories = () => listResource('admin', 'categories');
export const orders = () => listResource('commerce', 'orders');
/** Abdallah stores bookings and events together in `booking-events`, told apart by `recordType`. */
export const events = async () => (await listResource('events', 'booking-events')).filter((r) => r['recordType'] === 'event');
export const bookings = async () => (await listResource('events', 'booking-events')).filter((r) => r['recordType'] === 'booking');
