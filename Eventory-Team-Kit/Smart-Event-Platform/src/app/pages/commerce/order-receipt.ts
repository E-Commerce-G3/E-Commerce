import { orderStatuses, type Order, type OrderItem, type OrderPayment } from '../../models/order';

export interface ReceiptOrder {
  order: Order;
  companyId: string;
  lines: { item: OrderItem; totalFils: number }[];
  subtotalFils: number;
  deliveryFils: number | null;
  adjustmentFils: number;
  totalFils: number;
}

export function receiptFor(order: Order): ReceiptOrder | null {
  if (!hasText(order.id) || !hasText(order.createdAt) || !Number.isFinite(Date.parse(order.createdAt))
    || !Object.hasOwn(orderStatuses, order.status)
    || !hasText(order.address?.line1) || !hasText(order.address?.city)
    || (order.address.line2 != null && typeof order.address.line2 !== 'string')
    || !validReceiptPayment(order.payment, order.totalPrice)
    || !Array.isArray(order.items) || !order.items.length || !isMoney(order.totalPrice)) {
    return null;
  }

  const companyId = order.items[0]?.companyId;
  if (!hasText(companyId)) return null;

  const lines: ReceiptOrder['lines'] = [];
  for (const item of order.items) {
    if (!item || item.companyId !== companyId || !hasText(item.productId) || !hasText(item.productName)
      || !Number.isSafeInteger(item.quantity) || item.quantity < 1 || !isMoney(item.unitPrice)) {
      return null;
    }
    const totalFils = Math.round(item.unitPrice * 1000) * item.quantity;
    if (!Number.isSafeInteger(totalFils)) return null;
    lines.push({ item, totalFils });
  }

  const subtotalFils = lines.reduce((total, line) => total + line.totalFils, 0);
  if (!Number.isSafeInteger(subtotalFils)) return null;

  const totalFils = Math.round(order.totalPrice * 1000);
  const difference = totalFils - subtotalFils;
  return {
    order,
    companyId,
    lines,
    subtotalFils,
    deliveryFils: order.delivery ? Math.round(order.delivery.fee * 1000) : difference < 0 ? null : difference,
    adjustmentFils: Math.min(0, difference),
    totalFils,
  };
}

export function receiptTotals(orders: ReceiptOrder[]) {
  const sum = (select: (receipt: ReceiptOrder) => number) =>
    orders.reduce((total, receipt) => total + select(receipt), 0);
  const subtotalFils = sum(receipt => receipt.subtotalFils);
  const deliveryFils = sum(receipt => receipt.deliveryFils ?? 0);
  const adjustmentFils = sum(receipt => receipt.adjustmentFils);
  const totalFils = sum(receipt => receipt.totalFils);
  if (![subtotalFils, deliveryFils, adjustmentFils, totalFils].every(Number.isSafeInteger)) return null;

  return { subtotalFils, deliveryFils, adjustmentFils, totalFils };
}

function validReceiptPayment(payment: OrderPayment | undefined, total: number): boolean {
  if (payment?.method === 'mockCard' || payment?.method === 'cashOnDelivery') return true;
  return payment?.method === 'stripeSandbox' && payment.provider === 'stripe' && payment.testMode === true
    && payment.status === 'paid' && payment.originalCurrency === 'JOD' && ['JOD', 'USD'].includes(payment.paymentCurrency)
    && Number.isSafeInteger(payment.originalFils) && payment.originalFils === Math.round(total * 1000)
    && Number.isSafeInteger(payment.paymentMinor) && payment.paymentMinor >= 0
    && Number.isSafeInteger(payment.transactionPaymentMinor) && payment.transactionPaymentMinor >= payment.paymentMinor
    && typeof payment.checkoutSessionId === 'string' && payment.checkoutSessionId.startsWith('cs_test_')
    && typeof payment.paymentIntentId === 'string' && payment.paymentIntentId.startsWith('pi_')
    && Number.isFinite(Date.parse(payment.verifiedAt));
}

function hasText(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim();
}

function isMoney(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && Number.isSafeInteger(Math.round(value * 1000));
}
