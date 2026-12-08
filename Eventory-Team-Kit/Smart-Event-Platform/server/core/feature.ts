// The contract every file in server/features/ follows, plus input validation helpers.
// Agent A's files are named a-*.ts and Agent B's b-*.ts, so the two never edit the same file.

export interface Feature {
  /** Brief section 8 number(s) this endpoint serves, e.g. [6]. */
  brief: number[];
  /** URL name: POST /api/ai/<name>. Lowercase words and dashes. */
  name: string;
  handle: (body: any) => Promise<unknown>;
}

/** A file exports `default` as one Feature or a list of them. */
export type FeatureModule = { default: Feature | Feature[] };

export class BadRequest extends Error {
  readonly status = 400;
}

/** Stops the request with HTTP 400 and this message shown to the user. */
export function bad(message: string): never {
  throw new BadRequest(message);
}

export function text(value: unknown, field: string, opts: { required?: boolean; max?: number } = {}): string {
  const v = typeof value === 'string' ? value.trim() : '';
  if (opts.required !== false && !v) bad(`Enter ${field}.`);
  if (v.length > (opts.max ?? 2000)) bad(`${field[0].toUpperCase()}${field.slice(1)} is too long (max ${opts.max ?? 2000} characters).`);
  return v;
}

export function int(value: unknown, field: string, opts: { min?: number; max?: number; required?: boolean } = {}): number | undefined {
  if ((value === undefined || value === null || value === '') && opts.required === false) return undefined;
  const n = Number(value);
  if (!Number.isInteger(n)) bad(`Enter a whole number for ${field}.`);
  if (opts.min !== undefined && n < opts.min) bad(`${cap(field)} must be at least ${opts.min}.`);
  if (opts.max !== undefined && n > opts.max) bad(`${cap(field)} must be at most ${opts.max}.`);
  return n;
}

export function money(value: unknown, field: string, opts: { required?: boolean } = {}): number | undefined {
  if ((value === undefined || value === null || value === '') && opts.required === false) return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) bad(`Enter a valid amount (0 or more) for ${field}.`);
  return n;
}

export function date(value: unknown, field: string, opts: { required?: boolean; notPast?: boolean } = {}): string | undefined {
  if ((value === undefined || value === null || value === '') && opts.required === false) return undefined;
  const v = String(value ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00Z`))) bad(`Enter a valid ${field} (YYYY-MM-DD).`);
  if (opts.notPast) {
    const now = new Date();
    const today = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
    if (v < today) bad(`The ${field} can't be in the past.`);
  }
  return v;
}

export function email(value: unknown, field = 'an email address'): string {
  const v = String(value ?? '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) bad(`Enter a valid ${field.replace(/^an? /, '')}.`);
  return v;
}

/** A base64 image data URL (png, jpeg, webp, gif), at most ~6 MB. */
export function imageDataUrl(value: unknown, field = 'a photo'): string {
  const v = String(value ?? '');
  if (!/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v)) bad(`Upload ${field} (PNG, JPG, WebP or GIF).`);
  if (v.length > 8_000_000) bad(`The photo is too large. Use one under 6 MB.`);
  return v;
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
