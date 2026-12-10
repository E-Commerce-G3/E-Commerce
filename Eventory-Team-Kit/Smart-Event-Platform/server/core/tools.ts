// Shared tools the AI agents can call, plus the "card" shape the Angular UI shows.
// Every tool reads live MockAPI data; nothing here writes.
import * as data from './data.ts';
import type { ToolDefinition } from './llm.ts';

// ---- Rental rules: same values as src/app/services/rental-rules.ts (GHA-02, Ghaith) ----
// Integration 2026-12-09: delivery is paid through the 15% in customer prices, so the fee is 0.
export const RENTAL_DELIVERY_FEE = 0;
export const RENTAL_DEPOSIT_RATE = 0.2;
const BLOCKING_STATUSES = ['approved', 'delivered'];
const DAY_MS = 86_400_000;

export const isIsoDate = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

export function todayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function rentalDays(start: string, end: string): number {
  if (!isIsoDate(start) || !isIsoDate(end) || end < start) return 0;
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY_MS) + 1;
}

const round = (v: number) => Math.round(v * 1000) / 1000;

export function rentalQuote(product: any, days: number, quantity: number) {
  const daily = Number(product.dailyRentalPrice) || 0;
  const weekly = Number(product.weeklyRentalPrice) || 0;
  if (daily <= 0 || days < 1) return null;
  const weeks = weekly > 0 ? Math.floor(days / 7) : 0;
  const perUnit = weeks * weekly + (days - weeks * 7) * daily;
  const cost = round(perUnit * quantity);
  const deposit = round(cost * RENTAL_DEPOSIT_RATE);
  const totalPrice = round(cost + RENTAL_DELIVERY_FEE);
  return { days, rentalCost: cost, deliveryFee: RENTAL_DELIVERY_FEE, deposit, totalPrice, totalDue: round(totalPrice + deposit) };
}

export async function availableForRent(product: any, start: string, end: string): Promise<number> {
  const days = rentalDays(start, end);
  if (!days) return 0;
  const all = (await data.rentals()).filter(
    (r: any) => String(r.productId) === String(product.id) && BLOCKING_STATUSES.includes(r.status),
  );
  const stock = Number(product.quantity) || 0;
  let min = stock;
  const t0 = Date.parse(`${start}T00:00:00Z`);
  for (let i = 0; i < days; i++) {
    const day = new Date(t0 + i * DAY_MS).toISOString().slice(0, 10);
    const used = all.filter((r: any) => r.startDate <= day && day <= r.endDate).reduce((s: number, r: any) => s + Number(r.quantity || 0), 0);
    min = Math.min(min, stock - used);
  }
  return Math.max(0, min);
}

// ---- Cards shown in the UI ----

export type CardAction =
  | { type: 'open'; label: string; link: string }
  | { type: 'addToCart'; label: string; productId: string; quantity: number }
  | { type: 'rent'; label: string; productId: string; quantity: number; startDate: string; endDate: string };

export interface Card {
  kind: 'product' | 'service' | 'venue' | 'catering' | 'package' | 'company' | 'info';
  id: string;
  title: string;
  subtitle?: string;
  image?: string;
  price?: string;
  badges?: string[];
  details?: string[];
  actions: CardAction[];
}

export async function companyNames(): Promise<Map<string, string>> {
  try {
    return new Map((await data.companies()).map((c: any) => [String(c.id), String(c.name ?? '')]));
  } catch {
    return new Map();
  }
}

const jod = (n: unknown) => `${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 3 })} JOD`;

export function productCard(p: any, companyName = '', ctx: { quantity?: number; startDate?: string; endDate?: string; note?: string } = {}): Card {
  const canBuy = (p.offerType === 'sale' || p.offerType === 'both') && Number(p.salePrice) > 0;
  const canRent = (p.offerType === 'rent' || p.offerType === 'both') && Number(p.dailyRentalPrice) > 0;
  const prices: string[] = [];
  if (canBuy) prices.push(`Buy ${jod(p.salePrice)}`);
  if (canRent) prices.push(`Rent ${jod(p.dailyRentalPrice)}/day`);
  const quantity = Math.max(1, Math.floor(ctx.quantity ?? 1));
  const actions: CardAction[] = [{ type: 'open', label: 'View product', link: `/products/${p.id}` }];
  if (canRent && ctx.startDate && ctx.endDate) {
    actions.push({ type: 'rent', label: 'Rent these dates', productId: String(p.id), quantity, startDate: ctx.startDate, endDate: ctx.endDate });
  } else if (canRent) {
    actions.push({ type: 'open', label: 'Choose rental dates', link: `/rentals/details/${p.id}` });
  }
  if (canBuy) actions.push({ type: 'addToCart', label: 'Add to cart', productId: String(p.id), quantity });
  return {
    kind: 'product',
    id: String(p.id),
    title: String(p.name ?? 'Product'),
    subtitle: companyName || undefined,
    image: Array.isArray(p.images) ? p.images[0] : undefined,
    price: prices.join(' · ') || undefined,
    badges: [p.condition, `${p.quantity ?? 0} in stock`].filter(Boolean),
    details: ctx.note ? [ctx.note] : undefined,
    actions,
  };
}

export function serviceCard(kind: 'service' | 'venue' | 'catering' | 'package', r: any, companyName = ''): Card {
  const base = kind === 'service' ? 'services' : kind === 'venue' ? 'venues' : kind === 'catering' ? 'catering' : 'services';
  const price =
    kind === 'catering' ? `${jod(r.pricePerPerson)} per person` : r.price !== undefined ? jod(r.price) : undefined;
  const actions: CardAction[] = [];
  if (kind !== 'package') {
    actions.push({ type: 'open', label: 'View details', link: `/${base}/${r.id}` });
    actions.push({ type: 'open', label: 'Book', link: `/${base}/${r.id}/book` });
  }
  return {
    kind,
    id: String(r.id),
    title: String(r.name ?? kind),
    subtitle: companyName || undefined,
    image: Array.isArray(r.images) ? r.images[0] : undefined,
    price,
    badges: kind === 'venue' && r.capacity ? [`Up to ${r.capacity} guests`] : undefined,
    actions,
  };
}

// ---- Compact views for the model (keep prompts small) ----

export const productBrief = (p: any, companyName = '') => ({
  id: String(p.id),
  name: p.name,
  company: companyName || p.companyId,
  description: String(p.description ?? '').slice(0, 160),
  offerType: p.offerType,
  salePrice: p.salePrice,
  dailyRentalPrice: p.dailyRentalPrice,
  weeklyRentalPrice: p.weeklyRentalPrice,
  stock: p.quantity,
  condition: p.condition,
  categoryId: p.categoryId,
});

function matches(text: string, query: string): number {
  const words = query.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  if (!words.length) return 1;
  const hay = text.toLowerCase();
  let score = 0;
  for (const w of words) {
    const stem = w.replace(/(ies|es|s)$/, '');
    if (hay.includes(stem)) score++;
  }
  return score;
}

export async function searchProducts(args: { query?: string; offer_type?: string; max_sale_price?: number; max_daily_price?: number; limit?: number }) {
  const [all, names, cats] = await Promise.all([data.customerProducts(), companyNames(), data.categories().catch(() => [])]);
  const catName = new Map(cats.map((c: any) => [String(c.id), String(c.name ?? '')]));
  const query = String(args.query ?? '');
  return all
    .map((p: any) => ({ p, score: matches(`${p.name} ${p.description} ${catName.get(String(p.categoryId)) ?? ''}`, query) }))
    .filter(({ p, score }) => {
      if (query && score === 0) return false;
      if (args.offer_type === 'rent' && !(p.offerType === 'rent' || p.offerType === 'both')) return false;
      if (args.offer_type === 'sale' && !(p.offerType === 'sale' || p.offerType === 'both')) return false;
      if (args.max_sale_price != null && Number(p.salePrice) > args.max_sale_price) return false;
      if (args.max_daily_price != null && Number(p.dailyRentalPrice) > args.max_daily_price) return false;
      return true;
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, args.limit ?? 8)
    .map(({ p }) => productBrief(p, names.get(String(p.companyId))));
}

// ---- Tool definitions shared by the agents ----

export const tools = {
  searchProducts: {
    name: 'search_products',
    description:
      'Search the Eventory catalog of event equipment (chairs, tables, screens, sound, lighting, stages, decor). Use short English keywords. Returns ids, prices (JOD) and stock.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keywords, e.g. "chair" or "led screen"' },
        offer_type: { type: 'string', enum: ['sale', 'rent'] },
        max_sale_price: { type: 'number' },
        max_daily_price: { type: 'number' },
      },
      required: ['query'],
    },
    run: (args: any) => searchProducts(args),
  } satisfies ToolDefinition,

  checkAvailability: {
    name: 'check_rental_availability',
    description: 'How many units of a product are free to rent for every day of a date range, and the rental quote.',
    parameters: {
      type: 'object',
      properties: {
        product_id: { type: 'string' },
        quantity: { type: 'integer' },
        start_date: { type: 'string', description: 'YYYY-MM-DD' },
        end_date: { type: 'string', description: 'YYYY-MM-DD' },
      },
      required: ['product_id', 'quantity', 'start_date', 'end_date'],
    },
    run: async (args: any) => {
      if (!isIsoDate(args.start_date) || !isIsoDate(args.end_date)) return { error: 'Dates must be YYYY-MM-DD.' };
      if (args.end_date < args.start_date) return { error: 'The end date is before the start date.' };
      if (args.start_date < todayIso()) return { error: 'The start date is in the past.' };
      const product = await data.getRecord('products', 'products', String(args.product_id));
      if (!product) return { error: 'No product with that id.' };
      const available = await availableForRent(product, args.start_date, args.end_date);
      const quantity = Math.max(1, Math.floor(Number(args.quantity) || 1));
      return {
        product: product['name'],
        requested: quantity,
        available,
        enough: available >= quantity,
        quote: rentalQuote(product, rentalDays(args.start_date, args.end_date), Math.min(quantity, Math.max(available, 1))),
      };
    },
  } satisfies ToolDefinition,

  searchServices: {
    name: 'search_services',
    description:
      'Search services (photography, entertainment, setup, transport...), venues (halls, rooms, gardens) and catering. Returns ids, prices (JOD), capacity and available dates.',
    parameters: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: ['service', 'venue', 'catering', 'package', 'any'] },
        query: { type: 'string' },
        min_capacity: { type: 'integer' },
      },
      required: ['kind'],
    },
    run: (args: any) => searchServices(args),
  } satisfies ToolDefinition,
};

export async function searchServices(args: { kind?: string; query?: string; min_capacity?: number }) {
  const kind = args.kind ?? 'any';
  const [svc, ven, cat, pkg, names] = await Promise.all([
    kind === 'service' || kind === 'any' ? data.services().catch(() => []) : [],
    kind === 'venue' || kind === 'any' ? data.venues().catch(() => []) : [],
    kind === 'catering' || kind === 'any' ? data.catering().catch(() => []) : [],
    kind === 'package' || kind === 'any' ? data.packages().catch(() => []) : [],
    companyNames(),
  ]);
  const q = String(args.query ?? '');
  const tag = (k: string) => (r: any) => ({ kind: k, ...r });
  return [...svc.map(tag('service')), ...ven.map(tag('venue')), ...cat.map(tag('catering')), ...pkg.map(tag('package'))]
    .filter((r: any) => !q || matches(`${r.name} ${r.description ?? ''} ${(r.eventTypes ?? []).join(' ')}`, q) > 0 || kind !== 'any')
    .filter((r: any) => !args.min_capacity || r.kind !== 'venue' || Number(r.capacity) >= args.min_capacity)
    .slice(0, 10)
    .map((r: any) => ({
      kind: r.kind,
      id: String(r.id),
      name: r.name,
      company: names.get(String(r.companyId)) || r.companyId,
      price: r.price,
      pricePerPerson: r.pricePerPerson,
      minimumOrder: r.minimumOrder,
      capacity: r.capacity,
      location: typeof r.location === 'string' ? r.location : JSON.stringify(r.location ?? ''),
      availableDates: (r.availableDates ?? []).slice(0, 6),
      description: String(r.description ?? '').slice(0, 140),
    }));
}

/** Builds UI cards for every catalog item the agent looked at, in the order seen. */
export async function cardsFromToolResults(
  toolResults: { name: string; args: any; result: unknown }[],
  ctx: { quantity?: number; startDate?: string; endDate?: string; preferIds?: string[] } = {},
): Promise<Card[]> {
  // Each product's own availability check (if the agent ran one) decides its rent button.
  const checked = new Map<string, { quantity: number; startDate: string; endDate: string }>();
  for (const { name, args, result } of toolResults) {
    const r = result as any;
    if (name === 'check_rental_availability' && r && !r.error) {
      const quantity = Math.max(1, Math.min(Number(args.quantity) || 1, Number(r.available) || 0));
      checked.set(String(args.product_id), { quantity, startDate: args.start_date, endDate: args.end_date });
    }
  }
  const [allProducts, names] = await Promise.all([data.customerProducts(), companyNames()]);
  const productById = new Map(allProducts.map((p: any) => [String(p.id), p]));
  const seen = new Set<string>();
  const cards: Card[] = [];
  const pushProduct = (id: string, note?: string) => {
    const p = productById.get(id);
    if (!p || seen.has(`p${id}`)) return;
    seen.add(`p${id}`);
    const own = checked.get(id);
    cards.push(productCard(p, names.get(String(p.companyId)), { ...ctx, ...(own ?? {}), note }));
  };
  for (const id of ctx.preferIds ?? []) pushProduct(String(id));
  for (const { name, result } of toolResults) {
    if (name === 'search_products' && Array.isArray(result)) result.forEach((r: any) => pushProduct(String(r.id)));
    if (name === 'search_services' && Array.isArray(result)) {
      for (const r of result as any[]) {
        if (seen.has(`${r.kind}${r.id}`)) continue;
        seen.add(`${r.kind}${r.id}`);
        cards.push(serviceCard(r.kind, r, r.company));
      }
    }
  }
  return cards;
}
