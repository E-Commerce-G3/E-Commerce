import type { CartItem } from '../../../models/cart';
import type { MockPayment } from '../../../models/order';
import type { CheckoutSeller, CheckoutState } from '../checkout-session';

export type SellerProgress =
  | { status: 'ready' }
  | { status: 'checking' }
  | { status: 'confirmed'; orderId: string };

export interface AttemptSeller extends CheckoutSeller {
  progress: SellerProgress;
}

export interface CartCleanup {
  cartId: string;
  before: CartItem[];
  after: CartItem[];
}

export interface PaymentAttempt {
  customerId: string;
  reference: string;
  method: MockPayment['method'];
  sellers: AttemptSeller[];
  cartItems: (CartItem & { cartId: string; companyId: string })[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  cleanup?: CartCleanup;
  cleanedCartIds: string[];
  reviewRemaining: boolean;
  cartNeedsReview: boolean;
}

export function beginAttempt(checkout: CheckoutState, method: MockPayment['method']): PaymentAttempt {
  const companyByProduct = new Map(checkout.sellers.flatMap(seller =>
    seller.items.map(item => [item.productId, seller.companyId] as const),
  ));
  return {
    customerId: checkout.customerId,
    reference: crypto.randomUUID(),
    method,
    sellers: checkout.sellers.map(seller => ({ ...seller, progress: { status: 'ready' } })),
    cartItems: checkout.cartItems.map(item => ({
      ...item,
      companyId: companyByProduct.get(item.productId) ?? '',
    })),
    subtotal: checkout.subtotal,
    deliveryFee: checkout.deliveryFee,
    total: checkout.total,
    cleanedCartIds: [],
    reviewRemaining: false,
    cartNeedsReview: false,
  };
}

function storageKey(customerId: string): string {
  return `eventory.purchase-payment.v1.${customerId}`;
}

// Store recovery data for this tab. Contact and delivery details stay in CheckoutSession.
export function readAttempt(customerId: string): PaymentAttempt | null {
  if (!customerId) return null;
  try {
    const raw = sessionStorage.getItem(storageKey(customerId));
    const attempt: PaymentAttempt | null = raw ? JSON.parse(raw) : null;
    return attempt?.customerId === customerId && attempt.reference && Array.isArray(attempt.sellers)
      ? attempt : null;
  } catch {
    return null;
  }
}

export function saveAttempt(attempt: PaymentAttempt): void {
  sessionStorage.setItem(storageKey(attempt.customerId), JSON.stringify(attempt));
}

export function clearAttempt(customerId: string): void {
  sessionStorage.removeItem(storageKey(customerId));
}
