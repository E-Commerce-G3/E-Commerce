import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { defer, map, of, switchMap } from 'rxjs';
import type { Order, OrderDraft, OrderStatus } from '../models/order';
import { commerceUrl, listCommerceRecords, requireCommerceItems } from './commerce-api';

const allowedTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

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
      map(orders => orders.filter(order => order.items.every(item => item.companyId === companyId))),
    );
  }

  getById(id: string) {
    return defer(() => this.http.get<Order>(commerceUrl('orders', id))).pipe(map(requireCommerceItems));
  }

  create(draft: OrderDraft) {
    return defer(() => this.http.post<Order>(commerceUrl('orders'), orderPayload(draft)));
  }

  updateStatus(id: string, status: OrderStatus) {
    return this.getById(id).pipe(
      switchMap(order => {
        if (!Object.hasOwn(allowedTransitions, status) || !Object.hasOwn(allowedTransitions, order.status)) {
          throw new Error('Invalid order status.');
        }
        if (order.status === status) {
          return of(order);
        }
        if (!allowedTransitions[order.status].includes(status)) {
          throw new Error(`Cannot change an order from ${order.status} to ${status}.`);
        }
        return this.http.put<Order>(commerceUrl('orders', id), { status });
      }),
    );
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

  return {
    customerId,
    items,
    totalPrice,
    address: { line1: address.line1, city: address.city, line2: address.line2 },
    payment: { method },
    status: 'pending' as const,
    eventId: eventId ?? null,
    ...(checkoutRef === undefined ? {} : { checkoutRef }),
  };
}

function isMoney(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}
