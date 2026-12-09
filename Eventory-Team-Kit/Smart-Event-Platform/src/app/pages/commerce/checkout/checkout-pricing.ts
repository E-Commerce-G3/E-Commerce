import type { OrderItem } from '../../../models/order';
import type { CartLine } from '../cart-pricing';
import type { CheckoutSeller, CheckoutState } from '../checkout-session';

// Integration 2026-12-09: delivery is paid through the 15% included in every price
// (services/delivery-pricing.ts), so the flat 3 JOD fee per seller is now 0.
const deliveryFeeFils = 0;

export function summarizePurchase(lines: CartLine[]) {
  const groups = new Map<string, { items: OrderItem[]; subtotalFils: number }>();
  let hasIssue = false;

  for (const line of lines) {
    const companyId = line.product?.companyId?.trim();
    const name = line.product?.name?.trim();
    if (line.issue || !companyId || !name || line.totalFils === null || line.unitPrice === null) {
      hasIssue = true;
      continue;
    }

    const seller = groups.get(companyId) ?? { items: [], subtotalFils: 0 };
    seller.items.push({
      companyId,
      productId: line.item.productId,
      productName: name,
      quantity: line.item.quantity,
      unitPrice: Math.round(line.unitPrice * 1000) / 1000,
    });
    seller.subtotalFils += line.totalFils;
    groups.set(companyId, seller);
  }

  const subtotalFils = [...groups.values()].reduce((sum, seller) => sum + seller.subtotalFils, 0);
  const deliveryFils = groups.size * deliveryFeeFils;
  const totalFils = subtotalFils + deliveryFils;
  const valid = lines.length > 0 && !hasIssue && Number.isSafeInteger(totalFils) && totalFils >= 0;
  const sellers: CheckoutSeller[] = [...groups].map(([companyId, seller]) => ({
    companyId,
    items: seller.items,
    subtotal: seller.subtotalFils / 1000,
    deliveryFee: deliveryFeeFils / 1000,
    total: (seller.subtotalFils + deliveryFeeFils) / 1000,
  }));

  return { sellers, subtotal: subtotalFils / 1000, deliveryFee: deliveryFils / 1000, total: totalFils / 1000, valid };
}

export function purchaseQuote(lines: CartLine[]): string {
  return JSON.stringify(lines.map(line => [
    line.key, line.item.quantity, line.unitPrice, line.product?.companyId, line.product?.name, line.issue,
  ]).sort(([left], [right]) => String(left).localeCompare(String(right))));
}

export function matchesCheckout(checkout: CheckoutState, lines: CartLine[]): boolean {
  const summary = summarizePurchase(lines);
  const byCart = (items: CheckoutState['cartItems']) => items
    .map(({ cartId, productId, quantity }) => JSON.stringify([cartId, productId, quantity])).sort();
  return summary.valid
    && summary.total === checkout.total
    && summary.subtotal === checkout.subtotal
    && summary.deliveryFee === checkout.deliveryFee
    && JSON.stringify(byCart(checkout.cartItems)) === JSON.stringify(byCart(
      lines.map(line => ({ ...line.item, cartId: line.cart.id })),
    ))
    && JSON.stringify(quoteSellers(summary.sellers)) === JSON.stringify(quoteSellers(checkout.sellers));
}

export function quoteSellers(sellers: CheckoutSeller[]) {
  return sellers.map(seller => JSON.stringify([
    seller.companyId, seller.subtotal, seller.deliveryFee, seller.total,
    orderItemSignatures(seller.items),
  ])).sort();
}

export function orderItemSignatures(items: OrderItem[]): string[] {
  return items.map(item => JSON.stringify([
    item.productId, item.companyId, item.productName, item.quantity, item.unitPrice,
  ])).sort();
}
