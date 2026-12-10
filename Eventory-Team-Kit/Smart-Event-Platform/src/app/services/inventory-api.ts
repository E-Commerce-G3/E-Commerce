import { Injectable, inject } from '@angular/core';
import { defer, firstValueFrom, forkJoin, map, of, timeout } from 'rxjs';
import type { RentalDates } from '../models/cart';
import { purchaseDemandKey, type PurchaseApproval } from '../models/order';
import { buildInventory, inventoryDay, isQuantity, rentalAvailability, stockDay } from './inventory-stock';
import { OrdersApi } from './orders-api';
import { RentalsApi } from './rentals-api';
import { ProductCatalog, type CatalogProduct } from './product-catalog';
import { availabilityWindow, isSwitchedOn, windowAllows } from './product-availability';
import { todayIso } from './rental-rules';

export interface AvailabilityResult {
  approved: boolean;
  issues: string[];
}

interface PurchaseAvailabilityResult extends AvailabilityResult {
  approval?: PurchaseApproval;
}

export interface RentalDemand extends RentalDates {
  companyId: string;
  productId: string;
  quantity: number;
  rentalId?: string;
}

@Injectable({ providedIn: 'root' })
export class InventoryApi {
  private readonly products = inject(ProductCatalog);
  private readonly orders = inject(OrdersApi);
  private readonly rentals = inject(RentalsApi);

  readCompany(companyId: string) {
    return this.readCompanyData(companyId).pipe(map(({ products, orders, rentals }) => {
      const today = inventoryDay();
      const rows = buildInventory(products, orders, rentals, today);
      return { rows, today, omittedProducts: products.filter(product => typeof product.id !== 'string' || !product.id.trim()).length };
    }));
  }

  readForProducts(products: CatalogProduct[]) {
    return this.readAllocations(products.flatMap(product => product.companyId ? [product.companyId] : [])).pipe(
      map(({ orders, rentals }) => new Map(buildInventory(products, orders, rentals)
        .map(balance => [balance.product.id, balance]))),
    );
  }

  async validatePurchase(companyId: string, orderId: string): Promise<PurchaseAvailabilityResult> {
    try {
      const { products, orders, rentals } = await firstValueFrom(this.readCompanyData(companyId));
      const order = orders.find(candidate => candidate.id === orderId);
      if (!order || (order.status !== 'pending' && order.status !== 'confirmed')) {
        return outcome(['Select an order awaiting or already at confirmation.']);
      }

      const quantities = new Map<string, number>();
      for (const item of order.items) {
        if (!item || item.companyId !== companyId || !item.productId || !isQuantity(item.quantity)) {
          return outcome(['The order must contain valid quantities for a single matching seller.']);
        }
        quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
      }

      const inventory = new Map(buildInventory(products, orders, rentals, inventoryDay(), { orderId })
        .map(balance => [balance.product.id, balance]));
      const issues: string[] = [];
      for (const [productId, quantity] of quantities) {
        const balance = inventory.get(productId);
        if (!balance || !['sale', 'both'].includes(balance.product.offerType) || balance.saleAvailable === null) {
          issues.push(`Sale availability could not be verified for product #${productId}.`);
        } else if (!isSwitchedOn(balance.product) || !windowAllows(availabilityWindow(balance.product), todayIso())) {
          issues.push(`${balance.product.name} is outside its sale availability.`);
        } else if (!isQuantity(quantity) || quantity > balance.saleAvailable) {
          issues.push(`${balance.product.name} has ${balance.saleAvailable} units available for sale across current and future rentals.`);
        }
      }
      return issues.length ? outcome(issues) : {
        approved: true,
        issues: [],
        approval: { companyId, orderId, demandKey: purchaseDemandKey(order) },
      };
    } catch {
      return outcome(['Stock, orders or rentals could not be loaded. Refresh before approving.']);
    }
  }

  async validateRental(candidate: RentalDemand): Promise<AvailabilityResult> {
    const today = inventoryDay();
    const start = stockDay(candidate.startDate);
    const end = stockDay(candidate.endDate);
    if (!isQuantity(candidate.quantity) || !(start >= today && end >= start)) {
      return outcome(['Enter a positive whole quantity and a valid rental period starting today or later.']);
    }

    try {
      const { products, orders, rentals } = await firstValueFrom(this.readCompanyData(candidate.companyId));
      if (candidate.rentalId && !rentals.some(rental => rental.id === candidate.rentalId
        && rental.productId === candidate.productId && rental.status === 'pending'
        && rental.quantity === candidate.quantity && rental.startDate === candidate.startDate
        && rental.endDate === candidate.endDate)) {
        return outcome(['The selected request does not match this company and product.']);
      }
      const balance = buildInventory(products, orders, rentals, inventoryDay(), { rentalId: candidate.rentalId })
        .find(product => product.product.id === candidate.productId);
      if (!balance || !['rent', 'both'].includes(balance.product.offerType) || !isSwitchedOn(balance.product) ||
        !windowAllows(availabilityWindow(balance.product), candidate.startDate, candidate.endDate)) {
        return outcome(['This product is unavailable for rental.']);
      }
      const available = rentalAvailability(balance, candidate);
      if (available === null) return outcome(['Rental availability could not be verified.']);
      return outcome(candidate.quantity > available
        ? [`${balance.product.name} has ${available} units available throughout that period.`]
        : []);
    } catch {
      return outcome(['Stock, orders or rentals could not be loaded. Refresh before approving.']);
    }
  }

  private readCompanyData(companyId: string) {
    return defer(() => {
      if (!companyId.trim()) throw new Error('Company ID is required to read inventory.');
      return forkJoin({
        products: this.products.listByCompany(companyId),
        allocations: this.readAllocations([companyId]),
      }).pipe(map(({ products, allocations }) => ({ products, ...allocations })));
    });
  }

  private readAllocations(companyIds: string[]) {
    const ids = [...new Set(companyIds)];
    if (!ids.length) return of({ orders: [], rentals: [] });

    return forkJoin({
      orders: this.orders.list().pipe(timeout(12_000)),
      rentals: this.rentals.list(ids.length === 1 ? { companyId: ids[0] } : {}).pipe(timeout(12_000)),
    });
  }
}

function outcome(issues: string[]): AvailabilityResult {
  return { approved: issues.length === 0, issues };
}
