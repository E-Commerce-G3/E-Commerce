import type { CartItem } from './cart';
import type { Delivery } from './delivery';

export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'completed' | 'cancelled';

export const orderStatuses: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const orderTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  completed: [],
  cancelled: [],
};

export interface PurchaseApproval {
  companyId: string;
  orderId: string;
  demandKey: string;
}

export interface OrderItem extends CartItem {
  companyId: string;
  productName: string;
  unitPrice: number;
}

export interface OrderAddress {
  line1: string;
  city: string;
  line2?: string;
}

export interface MockPayment {
  method: 'mockCard' | 'cashOnDelivery';
}

export interface StripeSandboxPayment {
  method: 'stripeSandbox';
  provider: 'stripe';
  status: 'paid';
  testMode: true;
  checkoutSessionId: string;
  paymentIntentId: string;
  originalCurrency: 'JOD';
  originalFils: number;
  paymentCurrency: 'JOD' | 'USD';
  paymentMinor: number;
  transactionPaymentMinor: number;
  verifiedAt: string;
}

export type OrderPayment = MockPayment | StripeSandboxPayment;

export function paymentLabel(method: OrderPayment['method']): string {
  if (method === 'stripeSandbox') return 'Stripe Sandbox';
  return method === 'mockCard' ? 'Mock card' : 'Cash on delivery';
}

export interface OrderDraft {
  customerId: string;
  items: OrderItem[];
  totalPrice: number;
  address: OrderAddress;
  payment: OrderPayment;
  eventId?: string | null;
  checkoutRef?: string;
  delivery?: Delivery;
}

export interface Order extends OrderDraft {
  id: string;
  createdAt: string;
  status: OrderStatus;
}

export function belongsToCompany(order: Order, companyId: string): boolean {
  return !!companyId && Array.isArray(order.items) && order.items.length > 0
    && order.items.every(item => item?.companyId === companyId);
}

export function purchaseDemandKey(order: Order): string {
  return JSON.stringify(order.items.map(item =>
    JSON.stringify([item?.companyId, item?.productId, item?.quantity]),
  ).sort());
}
