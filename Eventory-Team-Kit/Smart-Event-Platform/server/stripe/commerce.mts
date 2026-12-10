import firebase from '../../firebase/web-config.json' with { type: 'json' };
import { environment } from '../../src/environments/environment.ts';
import type { Cart } from '../../src/app/models/cart.ts';
import type { Order, OrderAddress } from '../../src/app/models/order.ts';
import type { CatalogProduct } from '../../src/app/services/product-catalog.ts';
import { deliveryStreet, readDeliveryAddress } from '../../src/app/models/delivery.ts';
import { readDeliveryPartnerships, type CompanyApiDto } from '../../src/app/services/company-api-dto.ts';
import type { Category } from '../../src/app/models/category.ts';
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

type Resource = 'carts' | 'orders' | 'products' | 'rentals' | 'companies' | 'categories';
const roots = {
  carts: environment.api.commerce,
  orders: environment.api.commerce,
  products: environment.api.products,
  rentals: environment.api.rentals,
  companies: environment.api.companies.replace(/\/companies\/?$/, ''),
  categories: environment.api.admin,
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

export async function quote(uid: string, checkout: CheckoutState) {
  const shipping = readDeliveryAddress(checkout?.deliveryAddress);
  if (!shipping) throw new PaymentError(400, 'Enter a valid delivery address in Checkout.');
  const address: OrderAddress = { line1: deliveryStreet(shipping), city: shipping.city, line2: shipping.instructions };
  if (!Array.isArray(checkout.cartItems) || !Array.isArray(checkout.sellers)
    || checkout.sellers.some(seller => !Array.isArray(seller?.items))) {
    throw new PaymentError(400, 'Review your current cart in Checkout.');
  }

  const [rawCarts, products, rawOrders, rentals, companies, categories] = await Promise.all([
    mock<Cart[]>('carts', { query: { customerId: uid } }).catch(error =>
      error instanceof MockResponseError && error.status === 404 ? [] : Promise.reject(error)),
    mock<CatalogProduct[]>('products'), mock<Order[]>('orders'), mock<InventoryRental[]>('rentals'),
    mock<CompanyApiDto[]>('companies'), mock<Category[]>('categories'),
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
  const categoryId = categories.find(category => category.type === 'service' && category.name.trim().toLowerCase() === 'delivery')?.id;
  const directory = new Map(companies.map(company => [company.id, company]));
  const lines = carts.flatMap(cart => cart.items.map(item => {
    const balance = balances.get(item.productId);
    const product = balance?.product;
    const provider = directory.get(product?.deliveryProviderId);
    const seller = directory.get(product?.companyId);
    const eligible = categoryId && provider?.categoryId === categoryId && provider?.status === 'visible'
      && readDeliveryPartnerships(seller?.deliveryPartner).some(partner => partner.providerId === provider.id && partner.status === 'approved');
    const line = buildLine(cart, item, carts, product, balance?.saleAvailable ?? null);
    if (!eligible) line.issue = 'Delivery is unavailable.';
    return line;
  }));
  const summary = summarizePurchase(lines);
  if (!summary.valid || !matchesCheckout(checkout, lines)) {
    throw new PaymentError(409, 'Prices, stock, or your cart changed. Review Checkout before paying.');
  }
  return { address, shipping, contact: checkout.contact, sellers: summary.sellers, originalFils: Math.round(summary.total * 1000),
    carts: carts.map(({ id, items }) => ({ id, items })) };
}
