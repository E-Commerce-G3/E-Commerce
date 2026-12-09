// Shared shape for AI routes: put `data: { ai: {...} }` on each route so the AI hub (/ai) lists it.
import type { Route } from '@angular/router';

export interface AiRouteInfo {
  /** Brief section 8 numbers this page delivers. */
  brief: number[];
  title: string;
  summary: string;
  /** Who it's for; the hub groups by this. */
  audience: 'customer' | 'company' | 'admin';
}

export type AiRoute = Route & { data: { ai: AiRouteInfo } & Record<string, unknown> };

/** Builds a URL for a route in one of the AI route lists. */
export function aiLink(area: 'public' | 'company' | 'provider' | 'admin', path: string): string {
  return area === 'public' ? `/${path}` : `/${area}/${path}`;
}
