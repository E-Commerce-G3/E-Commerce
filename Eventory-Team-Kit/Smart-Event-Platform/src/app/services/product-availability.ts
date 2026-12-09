// Product availability window (integration 2026-12-09, decided by Ahmad, P1).
// `products.availability` stores { available, availableFrom, availableUntil } with
// `YYYY-MM-DD` dates. `availableFrom` is the first day the product can be bought or rented;
// `availableUntil` (optional) is the last day. Rental days are inclusive, so a rental must start
// on or after `availableFrom` and end on or before `availableUntil`. Older records have no
// dates and stay available.

export interface AvailabilityWindow {
  from: string | null;
  until: string | null;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isoOrNull(value: unknown): string | null {
  return typeof value === 'string' && ISO_DATE.test(value) ? value : null;
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function availabilityWindow(product: { availability?: unknown } | null | undefined): AvailabilityWindow {
  const availability = record(product?.availability);
  return { from: isoOrNull(availability['availableFrom']), until: isoOrNull(availability['availableUntil']) };
}

/** False only when the product is switched off (`available: false` or legacy `isAvailable: false`). */
export function isSwitchedOn(product: { availability?: unknown } | null | undefined): boolean {
  const availability = record(product?.availability);
  return availability['available'] !== false && availability['isAvailable'] !== false;
}

/** True when `start`…`end` (inclusive ISO dates) fall inside the window. */
export function windowAllows(window: AvailabilityWindow, start: string, end = start): boolean {
  return (!window.from || start >= window.from) && (!window.until || end <= window.until);
}

/** Why the product can't be ordered on `day`, or '' when it can. */
export function availabilityProblem(window: AvailabilityWindow, day: string): string {
  if (window.from && day < window.from) return `Available from ${window.from}.`;
  if (window.until && day > window.until) return `No longer available (until ${window.until}).`;
  return '';
}

/** Short label for listings, e.g. "Available 2026-12-20 – 2027-01-31". */
export function availabilityLabel(window: AvailabilityWindow): string {
  if (window.from && window.until) return `Available ${window.from} – ${window.until}`;
  if (window.from) return `Available from ${window.from}`;
  if (window.until) return `Available until ${window.until}`;
  return '';
}
