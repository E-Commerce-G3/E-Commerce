import firebase from '../../firebase/web-config.json' with { type: 'json' };
import { environment } from '../../src/environments/environment.ts';
import type { Cart } from '../../src/app/models/cart.ts';
import type { Order, OrderAddress } from '../../src/app/models/order.ts';
import type { CatalogProduct } from '../../src/app/services/product-catalog.ts';
import { withCustomerPrices } from '../../src/app/services/delivery-pricing.ts';
import { buildInventory, isQuantity, type InventoryRental } from '../../src/app/services/inventory-stock.ts';
import { buildLine } from '../../src/app/pages/commerce/cart-pricing.ts';
import type { CheckoutState } from '../../src/app/pages/commerce/checkout-session.ts';
import { matchesCheckout, summarizePurchase } from '../../src/app/pages/commerce/checkout/checkout-pricing.ts';

export class PaymentError extends Error {
  readonly status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

export class MockResponseError extends Error {
  readonly status: number;
  constructor(status: number) { super('A Commerce request failed.'); this.status = status; }
}

type Resource = 'carts' | 'orders' | 'products' | 'rentals';
const roots = {
  carts: environment.api.commerce,
  orders: environment.api.commerce,
  products: environment.api.products,
  rentals: environment.api.rentals,
};

export async function mock<T>(resource: Resource, options: {
  id?: string; query?: Record<string, string>; method?: string; body?: unknown;
} = {}): Promise<T> {
  const { id, query, method, body } = options;
  const url = new URL(roots[resource] + '/' + resource + (id ? '/' + encodeURIComponent(id) : ''));
  for (const [key, value] of Object.entries(query ?? {})) url.searchParams.set(key, value);
  const response = await fetch(url, {
    method, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10_000),
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (!response.ok) throw new MockResponseError(response.status);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export async function activeCustomer(authorization: string | undefined): Promise<string> {
  const token = authorization?.match(/^Bearer ([\w.-]{30,4096})$/i)?.[1];
  if (!token) throw new PaymentError(401, 'Sign in to continue.');
  const lookup = new URL('https://identitytoolkit.googleapis.com/v1/accounts:lookup');
  lookup.searchParams.set('key', firebase.apiKey);
  const response = await fetch(lookup, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken: token }), redirect: 'error', signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new PaymentError(401, 'Your Firebase session could not be verified.');
  const { users } = await response.json() as { users?: { localId: string; disabled?: boolean }[] };
  const user = users?.length === 1 ? users[0] : undefined;
  if (!user || user.disabled || !user.localId) throw new PaymentError(401, 'Your Firebase session could not be verified.');

  const accountUrl = new URL('/users/' + encodeURIComponent(user.localId) + '.json', firebase.databaseURL);
  accountUrl.searchParams.set('auth', token);
  const account = await fetch(accountUrl, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8_000) });
  const data = account.ok ? await account.json() : null;
  if (data?.accountType !== 'customer' || data?.status !== 'active') {
    throw new PaymentError(403, 'Stripe Sandbox checkout requires an active customer account.');
  }
  return user.localId;
}

function deliveryAddress(value: Partial<OrderAddress> | undefined): OrderAddress {
  const line1 = typeof value?.line1 === 'string' && value.line1.trim();
  const city = typeof value?.city === 'string' && value.city.trim();
  const line2 = value?.line2 === undefined ? '' : typeof value.line2 === 'string' ? value.line2.trim() : null;
  if (!line1 || line1.length > 250 || !city || city.length > 100 || line2 === null || line2.length > 250) {
    throw new PaymentError(400, 'Enter a valid delivery address in Checkout.');
  }
  return { line1, city, ...(line2 ? { line2 } : {}) };
}

export async function quote(uid: string, checkout: CheckoutState) {
  const address = deliveryAddress(checkout?.address);
  if (!Array.isArray(checkout.cartItems) || !Array.isArray(checkout.sellers)
    || checkout.sellers.some(seller => !Array.isArray(seller?.items))) {
    throw new PaymentError(400, 'Review your current cart in Checkout.');
  }

  const [rawCarts, products, rawOrders, rentals] = await Promise.all([
    mock<Cart[]>('carts', { query: { customerId: uid } }).catch(error =>
      error instanceof MockResponseError && error.status === 404 ? [] : Promise.reject(error)),
    mock<CatalogProduct[]>('products'), mock<Order[]>('orders'), mock<InventoryRental[]>('rentals'),
  ]);
  const carts = rawCarts.filter(cart => cart?.customerId === uid && cart.type === 'sale');
  if (carts.some(cart => !cart.id || !Array.isArray(cart.items) || !cart.items.length
    || cart.items.some(item => !item?.productId || !isQuantity(item.quantity))
    || new Set(cart.items.map(item => item.productId)).size !== cart.items.length)) {
    throw new PaymentError(409, 'Your cart has invalid items. Review it before paying.');
  }
  const ids = new Set(carts.flatMap(cart => cart.items.map(item => item.productId)));
  const balances = new Map(buildInventory(products.filter(product => ids.has(product?.id)),
    rawOrders.filter(order => Array.isArray(order?.items)), rentals).map(balance => [balance.product.id, balance]));
  const lines = carts.flatMap(cart => cart.items.map(item => {
    const balance = balances.get(item.productId);
    // Customers pay the company's price + the delivery partner's 15% (delivery-pricing.ts).
    return buildLine(cart, item, carts, balance && withCustomerPrices(balance.product), balance?.saleAvailable ?? null);
  }));
  const summary = summarizePurchase(lines);
  if (!summary.valid || !matchesCheckout(checkout, lines)) {
    throw new PaymentError(409, 'Prices, stock, or your cart changed. Review Checkout before paying.');
  }
  return { address, sellers: summary.sellers, originalFils: Math.round(summary.total * 1000),
    carts: carts.map(({ id, items }) => ({ id, items })) };
}
