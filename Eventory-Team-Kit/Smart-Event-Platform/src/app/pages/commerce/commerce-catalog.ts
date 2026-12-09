import { Injectable, inject } from '@angular/core';
import { firstValueFrom, map } from 'rxjs';
import type { Cart } from '../../models/cart';
import { CartsApi } from '../../services/carts-api';
import { InventoryApi } from '../../services/inventory-api';
import { rentalAvailability } from '../../services/inventory-stock';
import { withCustomerPrices } from '../../services/delivery-pricing';
import { ProductCatalog, type CatalogProduct } from '../../services/product-catalog';
import { buildLine } from './cart-pricing';

@Injectable({ providedIn: 'root' })
export class CommerceCatalog {
  private readonly products = inject(ProductCatalog);
  private readonly inventory = inject(InventoryApi);
  private readonly cartsApi = inject(CartsApi);

  async readPurchase(customerId: string) {
    const carts = (await firstValueFrom(this.cartsApi.listByCustomer(customerId)))
      .filter(cart => cart.type === 'sale');
    return this.linesFor(carts);
  }

  /** Priced purchase lines for the given sale carts (the account's, or the guest cart). */
  async linesFor(carts: Cart[]) {
    const { products, stock } = await this.readCart(carts);
    return carts.flatMap(cart =>
      cart.items.map(item => buildLine(cart, item, carts, products.get(item.productId),
        stock.get(cart.id)?.get(item.productId) ?? null)),
    );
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

  /** The product at customer prices: the company's price + the delivery partner's 15%. */
  getProduct(id: string) {
    return this.products.getById(id).pipe(map(product => product && withCustomerPrices(product)));
  }
}
