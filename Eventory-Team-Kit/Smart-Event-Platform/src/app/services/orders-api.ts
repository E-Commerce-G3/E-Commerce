import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { defer, map, of, switchMap } from 'rxjs';
import { readDeliveryAddress, type Delivery } from '../models/delivery';
import { deliveryFeeFils } from './delivery-pricing';
import { belongsToCompany, orderTransitions, purchaseDemandKey, type Order, type OrderDraft, type OrderStatus, type PurchaseApproval } from '../models/order';
import { commerceUrl, listCommerceRecords, requireCommerceItems } from './commerce-api';

export interface CompanyOrderUpdate {
  companyId: string;
  expectedStatus: OrderStatus;
  approval?: PurchaseApproval;
}

export class OrderStatusChangeError extends Error {}

@Injectable({ providedIn: 'root' })
export class OrdersApi {
  private readonly http = inject(HttpClient);

  list() {
    return listCommerceRecords<Order>(this.http, 'orders');
  }

  listByCustomer(customerId: string) {
    return listCommerceRecords<Order>(this.http, 'orders', { field: 'customerId', value: customerId });
  }

  listByCheckout(customerId: string, checkoutRef: string) {
    return this.listByCustomer(customerId).pipe(
      map(orders => orders.filter(order => order.checkoutRef === checkoutRef)),
    );
  }

  listByEvent(eventId: string) {
    return listCommerceRecords<Order>(this.http, 'orders', { field: 'eventId', value: eventId });
  }

  listByCompany(companyId: string) {
    return this.list().pipe(
      map(orders => orders.filter(order => belongsToCompany(order, companyId))),
    );
  }

  getById(id: string) {
    return defer(() => this.http.get<Order>(commerceUrl('orders', id), { cache: 'no-store' })).pipe(map(requireCommerceItems));
  }

  create(draft: OrderDraft) {
    return defer(() => this.http.post<Order>(commerceUrl('orders'), orderPayload(draft)));
  }

  updateStatus(id: string, status: OrderStatus, context: CompanyOrderUpdate) {
    return this.getById(id).pipe(
      switchMap(order => {
        if (order.id !== id || !belongsToCompany(order, context.companyId)) {
          throw new OrderStatusChangeError('This order is unavailable for the current company.');
        }
        if (!Object.hasOwn(orderTransitions, status) || !Object.hasOwn(orderTransitions, order.status)) {
          throw new OrderStatusChangeError('The order status is unavailable.');
        }
        if (order.status === status) return of(order);
        if (order.status !== context.expectedStatus || !orderTransitions[order.status].includes(status)) {
          throw new OrderStatusChangeError('The order changed. Refresh it before choosing another action.');
        }

        if (order.delivery && status !== 'confirmed' && status !== 'cancelled') {
          throw new OrderStatusChangeError('The assigned delivery provider manages shipping and delivery.');
        }
        const approval = context.approval;
        if (status === 'confirmed' && (approval?.orderId !== id || approval.companyId !== context.companyId
          || approval.demandKey !== purchaseDemandKey(order))) {
          throw new OrderStatusChangeError('The order items changed or stock has not been verified. Check availability again.');
        }
        const delivery = order.delivery && { ...order.delivery,
          status: status === 'confirmed' ? 'requested' : 'cancelled' };
        return this.http.put<Order>(commerceUrl('orders', id), { status, ...(delivery ? { delivery } : {}) });
      }),
    );
  }

  updateDelivery(id: string, change: (order: Order) => { delivery: Delivery; status?: OrderStatus }) {
    return this.getById(id).pipe(switchMap(order => {
      if (order.id !== id) throw new Error('This order is unavailable.');
      return this.http.put<Order>(commerceUrl('orders', id), change(order));
    }));
  }
}

function orderPayload(draft: OrderDraft) {
  const { customerId, totalPrice, address, payment, eventId, checkoutRef } = draft;
  if (!customerId.trim() || !isMoney(totalPrice)) {
    throw new Error('An order requires a Firebase customer ID and a non-negative total.');
  }
  if (!address?.line1?.trim() || !address?.city?.trim()) {
    throw new Error('A delivery address and city are required.');
  }
  const method = payment?.method;
  if (method !== 'mockCard' && method !== 'cashOnDelivery') {
    throw new Error('Choose a supported mock payment method.');
  }
  if (eventId != null && !eventId.trim()) {
    throw new Error('An event ID must be non-empty when provided.');
  }

  if (checkoutRef !== undefined && !checkoutRef.trim()) {
    throw new Error('A checkout reference must be non-empty when provided.');
  }

  if (draft.items.length === 0) {
    throw new Error('An order must have at least one item.');
  }
  const seller = draft.items[0].companyId;
  const items = draft.items.map(({ productId, companyId, productName, quantity, unitPrice }) => {
    if (!productId.trim() || !companyId.trim() || !productName.trim() || companyId !== seller) {
      throw new Error('Each order item requires a product ID, name and the same selling company.');
    }
    if (!Number.isSafeInteger(quantity) || quantity < 1 || !isMoney(unitPrice)) {
      throw new Error('Order item quantities must be positive integers and prices must be non-negative.');
    }
    return { productId, companyId, productName, quantity, unitPrice };
  });

  const { delivery } = draft;
  const subtotal = items.reduce((sum, item) => sum + Math.round(item.unitPrice * 1000) * item.quantity, 0);
  if (!delivery?.providerId?.trim() || !readDeliveryAddress(delivery.address) || delivery.status !== 'awaitingCompany'
    || delivery.rejected.length || Math.round(delivery.subtotal * 1000) !== subtotal
    || Math.round(delivery.fee * 1000) !== deliveryFeeFils(subtotal)
    || Math.round(totalPrice * 1000) !== subtotal + deliveryFeeFils(subtotal)) {
    throw new Error('Review the delivery provider, address and fee in Checkout.');
  }
  return {
    customerId,
    delivery,
    items,
    totalPrice,
    address: { line1: address.line1, city: address.city, line2: address.line2 },
    payment: { method },
    status: 'pending' as const,
    // MockAPI fills a missing createdAt with a random recent date, so the real time is sent.
    // Reports and delivery earnings compare it with dates (integration 2026-12-09).
    createdAt: new Date().toISOString(),
    eventId: eventId ?? null,
    ...(checkoutRef === undefined ? {} : { checkoutRef }),
  };
}

function isMoney(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}
