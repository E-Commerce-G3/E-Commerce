import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { defer, map } from 'rxjs';
import type { Cart, CartDraft, CartSelection } from '../models/cart';
import { commerceUrl, listCommerceRecords, requireCommerceItems } from './commerce-api';

@Injectable({ providedIn: 'root' })
export class CartsApi {
  private readonly http = inject(HttpClient);

  listByCustomer(customerId: string) {
    return listCommerceRecords<Cart>(this.http, 'carts', { field: 'customerId', value: customerId });
  }

  getById(id: string) {
    return defer(() => this.http.get<Cart>(commerceUrl('carts', id), { cache: 'no-store' })).pipe(map(requireCommerceItems));
  }

  create(draft: CartDraft) {
    return defer(() => {
      const url = commerceUrl('carts');
      if (!draft.customerId.trim()) {
        throw new Error('A Firebase customer ID is required.');
      }
      return this.http.post<Cart>(url, { customerId: draft.customerId, ...cartPayload(draft) });
    });
  }

  update(id: string, selection: CartSelection) {
    return defer(() => this.http.put<Cart>(commerceUrl('carts', id), cartPayload(selection)));
  }

  delete(id: string) {
    return defer(() => this.http.delete(commerceUrl('carts', id))).pipe(map(() => undefined));
  }
}

function cartPayload(selection: CartSelection) {
  if (selection.items.length === 0) {
    throw new Error('A cart must have at least one item. Delete an empty cart.');
  }

  const items = selection.items.map(({ productId, quantity }) => {
    if (!productId.trim() || !Number.isSafeInteger(quantity) || quantity < 1) {
      throw new Error('Each cart item requires a product ID and a positive integer quantity.');
    }
    return { productId, quantity };
  });

  if (new Set(items.map(item => item.productId)).size !== items.length) {
    throw new Error('Combine duplicate products into one cart item.');
  }

  const quantity = items.reduce((sum, item) => sum + item.quantity, 0);
  if (!Number.isSafeInteger(quantity)) {
    throw new Error('The total cart quantity exceeds the supported range.');
  }

  if (selection.type === 'sale' && selection.rentalDates === null) {
    return { items, quantity, type: selection.type, rentalDates: null };
  }

  if (selection.type !== 'rent' || !selection.rentalDates) {
    throw new Error('Use no rental dates for sale carts and a date range for rental carts.');
  }

  const { startDate, endDate } = selection.rentalDates;
  if (!isCalendarDate(startDate) || !isCalendarDate(endDate) || endDate <= startDate) {
    throw new Error('Rental dates must be valid YYYY-MM-DD dates with the end after the start.');
  }

  return { items, quantity, type: selection.type, rentalDates: { startDate, endDate } };
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
