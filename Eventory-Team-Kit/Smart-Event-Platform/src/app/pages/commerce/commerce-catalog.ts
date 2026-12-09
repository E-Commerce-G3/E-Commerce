import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Cart } from '../../models/cart';
import { CartsApi } from '../../services/carts-api';
import { InventoryApi } from '../../services/inventory-api';
import { rentalAvailability } from '../../services/inventory-stock';
import { DeliveryPartners, partnershipWith } from '../../services/delivery-partners';
import { ProductCatalog, type CatalogProduct } from '../../services/product-catalog';
import { buildLine } from './cart-pricing';

@Injectable({ providedIn: 'root' })
export class CommerceCatalog {
  private readonly partners = inject(DeliveryPartners);
  private readonly products = inject(ProductCatalog);
  private readonly inventory = inject(InventoryApi);
  private readonly cartsApi = inject(CartsApi);

  async readPurchase(customerId: string) {
    const carts = (await firstValueFrom(this.cartsApi.listByCustomer(customerId)))
      .filter(cart => cart.type === 'sale');
    if (!carts.length) return [];
    const [{ products, stock }, { companies, providers }] = await Promise.all([
      this.readCart(carts), this.partners.directory(),
    ]);
    const sellers = new Map(companies.map(company => [company.id, company]));
    const visibleProviders = new Set(providers.map(provider => provider.id));
    return carts.flatMap(cart => cart.items.map(item => {
      const product = products.get(item.productId);
      const line = buildLine(cart, item, carts, product, stock.get(cart.id)?.get(item.productId) ?? null);
      const company = sellers.get(product?.companyId ?? '');
      const providerId = product?.deliveryProviderId ?? '';
      if (product && !line.issue && (!company || !visibleProviders.has(providerId)
        || partnershipWith(company, providerId)?.status !== 'approved')) {
        line.issue = 'Delivery is unavailable until the seller assigns an approved partner.';
      }
      return line;
    }));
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
