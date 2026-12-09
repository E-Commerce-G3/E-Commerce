import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout, type Observable } from 'rxjs';
import { belongsToCompany, orderStatuses, orderTransitions, type Order, type OrderStatus } from '../../../models/order';
import { InventoryApi } from '../../../services/inventory-api';
import { OrdersApi, OrderStatusChangeError } from '../../../services/orders-api';
import { AuthService } from '../../../services/auth';
import { CompaniesApi } from '../../../services/companies-api';
import { CurrentCompany } from '../../../shared/current-company';

interface OrderChangeResult {
  tone: 'success' | 'error';
  messages: string[];
  order?: Order | null;
}

@Injectable({ providedIn: 'root' })
export class CompanyOrderUpdates {
  private readonly orders = inject(OrdersApi);
  private readonly inventory = inject(InventoryApi);
  private readonly auth = inject(AuthService);
  private readonly currentCompany = inject(CurrentCompany);
  private readonly companiesApi = inject(CompaniesApi);
  private readonly writes = new Set<string>();

  async change(companyId: string, id: string, expectedStatus: OrderStatus, target: OrderStatus): Promise<OrderChangeResult> {
    return this.guarded(id, () => this.attempt(companyId, id, expectedStatus, target, () => this.canManage(companyId)));
  }

  /**
   * Integration 2026-12-09: the seller's accepted delivery partner ships and delivers its orders.
   * Only confirmed → shipped and shipped → delivered; confirming and cancelling stay with the seller.
   */
  async changeAsDeliveryPartner(
    companyId: string, id: string, expectedStatus: OrderStatus, target: 'shipped' | 'delivered',
  ): Promise<OrderChangeResult> {
    if (target !== 'shipped' && target !== 'delivered') return rejection(['Delivery partners can only ship and deliver.']);
    return this.guarded(id, () => this.attempt(companyId, id, expectedStatus, target, () => this.isDeliveryPartner(companyId)));
  }

  private async guarded(id: string, run: () => Promise<OrderChangeResult>): Promise<OrderChangeResult> {
    if (this.writes.has(id)) return rejection(['This order is already being updated.']);
    this.writes.add(id);
    try {
      return await run();
    } finally {
      this.writes.delete(id);
    }
  }

  private async attempt(
    companyId: string, id: string, expectedStatus: OrderStatus, target: OrderStatus, verify: () => Promise<boolean>,
  ): Promise<OrderChangeResult> {
    if (!(await verify())) return rejection(['Access to this order could not be verified. Sign in again to continue.']);
    const current = await this.read(companyId, id);
    if (current == null) return this.unavailable(current);
    if (!Object.hasOwn(orderTransitions, target) || !Object.hasOwn(orderTransitions, current.status)) {
      return rejection(['The order status is unavailable.'], current);
    }
    if (current.status === target) return success(current, 'already');
    if (current.status !== expectedStatus || !orderTransitions[current.status].includes(target)) {
      return rejection(['The order changed or this transition is unavailable. Review its current status.'], current);
    }

    const availability = target === 'confirmed' ? await this.inventory.validatePurchase(companyId, id) : undefined;
    if (availability && (!availability.approved || !availability.approval)) {
      return rejection(availability.issues.length ? availability.issues : ['Stock could not be verified.'], current);
    }

    if (!(await verify())) return rejection(['Access to this order changed. Sign in again to continue.'], current);

    try {
      await request(this.orders.updateStatus(id, target, { companyId, expectedStatus, approval: availability?.approval }));
    } catch (error) {
      // A request can fail after MockAPI applies the write. Check the record before reporting the outcome.
      const latest = await this.read(companyId, id);
      if (latest?.status === target) return this.updated(companyId, latest);
      if (latest === null) return this.unavailable(latest);
      if (error instanceof OrderStatusChangeError) return rejection([error.message], latest);
      if (!latest) return rejection(['We couldn’t verify the update. Refresh the order before trying again.']);
      return rejection([`The saved status is ${statusLabel(latest)}. Review it before trying another action.`], latest);
    }

    const latest = await this.read(companyId, id);
    if (latest?.status === target) return this.updated(companyId, latest);
    if (latest) {
      return rejection([`The saved status is ${statusLabel(latest)}. Review it before trying another action.`], latest);
    }
    return this.unavailable(latest);
  }

  /** The signed-in provider is the seller's accepted delivery partner (fresh read of the seller). */
  private async isDeliveryPartner(companyId: string): Promise<boolean> {
    try {
      const access = await this.auth.sessionAccess();
      if (access?.account?.accountType !== 'serviceProvider') return false;
      const [provider, seller] = await Promise.all([
        this.currentCompany.company(),
        request(this.companiesApi.getCompanyById(companyId)),
      ]);
      const partner = seller?.deliveryPartner;
      return !!provider && provider.userId === access.user.uid
        && partner?.providerId === provider.id && partner.status === 'accepted';
    } catch {
      return false;
    }
  }

  private async canManage(companyId: string): Promise<boolean> {
    try {
      const access = await this.auth.sessionAccess();
      // Integration 2026-12-09: only companies sell; service providers have no orders.
      if (access?.account?.accountType !== 'company') return false;
      const company = await this.currentCompany.company();
      return company?.id === companyId && company.userId === access.user.uid
        && (await this.auth.ready())?.uid === access.user.uid;
    } catch {
      return false;
    }
  }

  private async read(companyId: string, id: string): Promise<Order | null | undefined> {
    try {
      const order = await request(this.orders.getById(id));
      return order.id === id && belongsToCompany(order, companyId) ? order : null;
    } catch (error) {
      if (error instanceof HttpErrorResponse && [401, 403, 404].includes(error.status)) return null;
      return undefined;
    }
  }

  private unavailable(current: null | undefined): OrderChangeResult {
    return rejection([current === null
      ? 'This order is unavailable for the current company.'
      : 'We couldn’t verify the saved order. Refresh it before trying again.'], current);
  }

  private async updated(companyId: string, order: Order): Promise<OrderChangeResult> {
    const result = success(order, 'now');
    try {
      await request(this.inventory.readCompany(companyId));
    } catch {
      result.messages.push('Inventory could not be refreshed. Reopen Inventory Management to check current balances.');
    }
    return result;
  }
}

function request<T>(stream: Observable<T>): Promise<T> {
  return firstValueFrom(stream.pipe(timeout(12_000)));
}

function statusLabel(order: Order): string {
  return Object.hasOwn(orderStatuses, order.status) ? orderStatuses[order.status] : 'unavailable';
}

function success(order: Order, when: 'already' | 'now'): OrderChangeResult {
  return { tone: 'success', order, messages: [`Order #${order.id} is ${when} ${statusLabel(order).toLowerCase()}.`] };
}

function rejection(messages: string[], order?: Order | null): OrderChangeResult {
  return { tone: 'error', messages, order };
}
