// Shared by Agent A's planner features (a-planner-*.ts). Exports no feature itself.
import * as data from '../core/data.ts';
import { companyNames, productCard, searchProducts, serviceCard, type Card } from '../core/tools.ts';

/** A short catalog overview so the model plans with real price levels (JOD). */
export async function catalogOverview(): Promise<string> {
  const [products, services, venues, catering, packages] = await Promise.all([
    data.customerProducts().catch(() => []),
    data.services().catch(() => []),
    data.venues().catch(() => []),
    data.catering().catch(() => []),
    data.packages().catch(() => []),
  ]);
  const lines = [
    ...products.slice(0, 40).map((p: any) => `product "${p.name}": ${p.salePrice ? `buy ${p.salePrice}` : ''} ${p.dailyRentalPrice ? `rent ${p.dailyRentalPrice}/day` : ''}, stock ${p.quantity}`),
    ...services.slice(0, 15).map((s: any) => `service "${s.name}": ${s.price}`),
    ...venues.slice(0, 15).map((v: any) => `venue "${v.name}": ${v.price}, capacity ${v.capacity}`),
    ...catering.slice(0, 15).map((c: any) => `catering "${c.name}": ${c.pricePerPerson} per person, minimum ${c.minimumOrder}`),
    ...packages.slice(0, 10).map((p: any) => `package "${p.name}": ${p.price}`),
  ];
  return lines.length ? `Eventory catalog (JOD):\n${lines.join('\n')}` : 'The Eventory catalog is empty.';
}

/** Finds real catalog products for a list of needed items and returns cards with quantities. */
export async function cardsForItems(items: { keyword: string; quantity?: number; why?: string }[], limitPerItem = 1): Promise<Card[]> {
  const [all, names] = await Promise.all([data.customerProducts(), companyNames()]);
  const cards: Card[] = [];
  const seen = new Set<string>();
  for (const item of items.slice(0, 12)) {
    const keyword = String(item.keyword ?? '').slice(0, 60);
    if (!keyword) continue;
    // Search a few more than needed so out-of-stock products can be skipped.
    const found = await searchProducts({ query: keyword, limit: limitPerItem + 3 });
    let added = 0;
    for (const f of found) {
      if (added >= limitPerItem) break;
      if (seen.has(f.id)) continue;
      const p = all.find((x: any) => String(x.id) === f.id);
      if (!p || !(Number(p.quantity) > 0)) continue;
      seen.add(f.id);
      added++;
      const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
      cards.push(productCard(p, names.get(String(p.companyId)), { quantity: qty, note: `${qty} × for: ${item.why || keyword}` }));
    }
  }
  return cards;
}

export async function venueAndServiceCards(minCapacity?: number): Promise<Card[]> {
  const [venues, catering, names] = await Promise.all([data.venues().catch(() => []), data.catering().catch(() => []), companyNames()]);
  return [
    ...venues.filter((v: any) => !minCapacity || Number(v.capacity) >= minCapacity).slice(0, 2).map((v: any) => serviceCard('venue', v, names.get(String(v.companyId)))),
    ...catering.slice(0, 1).map((c: any) => serviceCard('catering', c, names.get(String(c.companyId)))),
  ];
}

export const JSON_ONLY = 'Reply with JSON only, no markdown, no text outside the JSON.';
