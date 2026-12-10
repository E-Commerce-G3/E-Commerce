import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Cart } from '../../models/cart';
import { CartsApi } from '../../services/carts-api';
import { InventoryApi } from '../../services/inventory-api';
import { rentalAvailability } from '../../services/inventory-stock';
import { DeliveryPartners, partnershipWith } from '../../services/delivery-partners';
import { ProductCatalog, type CatalogProduct } from '../../services/product-catalog';
import { buildLine } from './cart-pricing';

export const UNDELIVERABLE = 'Delivery is unavailable until the seller assigns an approved partner.';

@Injectable({ providedIn: 'root' })
export class CommerceCatalog {
  private readonly partners = inject(DeliveryPartners);
  private readonly products = inject(ProductCatalog);
  private readonly inventory = inject(InventoryApi);
  private readonly cartsApi = inject(CartsApi);

  async readPurchase(customerId: string) {
    const carts = (await firstValueFrom(this.cartsApi.listByCustomer(customerId)))
      .filter(cart => cart.type === 'sale');
    return this.linesFor(carts);
  }

  /** Priced purchase lines for the given sale carts (the account's, or the guest cart). A line whose
   *  seller has no approved delivery partner gets an issue, so it can't be checked out (Ahmad, 2026-12-09). */
  async linesFor(carts: Cart[]) {
    if (!carts.length) return [];
    const { products, stock } = await this.readCart(carts);
    const blocked = await this.undeliverable(products.values());
    return carts.flatMap(cart => cart.items.map(item => {
      const product = products.get(item.productId);
      const line = buildLine(cart, item, carts, product, stock.get(cart.id)?.get(item.productId) ?? null);
      if (product && !line.issue && blocked.has(product.id)) line.issue = UNDELIVERABLE;
      return line;
    }));
  }

  /** IDs of the products whose seller has no approved delivery partner for them (can't be checked out). */
  async undeliverable(products: Iterable<CatalogProduct | null | undefined>): Promise<Set<string>> {
    const list = [...products].filter((product): product is CatalogProduct => !!product);
    if (!list.length) return new Set();
    const { companies, providers } = await this.partners.directory();
    const sellers = new Map(companies.map(company => [company.id, company]));
    const visibleProviders = new Set(providers.map(provider => provider.id));
    return new Set(list.filter(product => {
      const company = sellers.get(product.companyId ?? '');
      const providerId = product.deliveryProviderId ?? '';
      return !company || !visibleProviders.has(providerId) || partnershipWith(company, providerId)?.status !== 'approved';
    }).map(product => product.id));
  }

  async readCart(carts: Cart[]) {
    const productIds = new Set(carts.flatMap(cart => cart.items.map(item => item.productId)));
    const products = new Map(await Promise.all([...productIds]
      .map(async id => [id, await firstValueFrom(this.getProduct(id))] as const)));
    const catalog = [...products.values()].filter((product): product is CatalogProduct => !!product);
    const inventory = await firstValueFrom(this.inventory.readForProducts(catalog));
    const stock = new Map(carts.map(cart => [cart.id, new Map(cart.items.map(item => {
      const balance = inventory.get(item.productId);
      const available = !balance ? null : cart.type === 'sale'
        ? balance.saleAvailable : rentalAvailability(balance, cart.rentalDates);
      return [item.productId, available];
    }))]));

    return { products, stock };
  }

  getProduct(id: string) {
    return this.products.getById(id);
  }
}
