// Commerce reporting definitions (P1 Ahmad, integration 2026-12-09). Admin and company reports use
// these so every page counts sales and payments the same way.
//
// - Fulfillment: purchase revenue counts orders whose stock is committed (confirmed, shipped,
//   delivered and completed), matching the inventory contract. Pending and cancelled orders count zero.
// - Payment: Stripe Sandbox can pay several seller orders in one checkout. The payment is counted
//   once per Checkout Session, never once per order. Mock card and cash on delivery store only the
//   method, so they are counted by order and are not proof of payment.
import type { Order, OrderStatus } from '../models/order';

export const committedOrderStatuses: readonly OrderStatus[] = ['confirmed', 'shipped', 'delivered', 'completed'];

export function isCommittedOrder(order: Pick<Order, 'status'>): boolean {
  return committedOrderStatuses.includes(order.status);
}

/** Total JOD of committed orders, summed in fils to avoid floating-point drift. */
export function purchaseRevenue(orders: readonly Order[]): number {
  const fils = orders
    .filter(isCommittedOrder)
    .reduce((sum, order) => sum + (Number.isFinite(order.totalPrice) ? Math.round(order.totalPrice * 1000) : 0), 0);
  return fils / 1000;
}

export interface PaymentSummary {
  /** Distinct verified Stripe Sandbox Checkout Sessions. */
  stripePayments: number;
  stripeOrders: number;
  mockCardOrders: number;
  cashOnDeliveryOrders: number;
}

export function paymentSummary(orders: readonly Order[]): PaymentSummary {
  const sessions = new Set<string>();
  const summary: PaymentSummary = { stripePayments: 0, stripeOrders: 0, mockCardOrders: 0, cashOnDeliveryOrders: 0 };
  for (const order of orders) {
    const payment = order.payment;
    if (payment?.method === 'stripeSandbox') {
      summary.stripeOrders += 1;
      if (payment.status === 'paid' && payment.checkoutSessionId) sessions.add(payment.checkoutSessionId);
    } else if (payment?.method === 'mockCard') {
      summary.mockCardOrders += 1;
    } else if (payment?.method === 'cashOnDelivery') {
      summary.cashOnDeliveryOrders += 1;
    }
  }
  summary.stripePayments = sessions.size;
  return summary;
}
