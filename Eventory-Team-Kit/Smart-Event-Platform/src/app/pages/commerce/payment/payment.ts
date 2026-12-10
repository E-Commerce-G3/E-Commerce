import { HttpErrorResponse } from '@angular/common/http';
import { DecimalPipe } from '@angular/common';
import { CurrencyNote, MoneyPipe } from '../../../shared/i18n/locale';
import { ChangeDetectionStrategy, Component, computed, effect, inject, isDevMode, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import type { OrderPayment } from '../../../models/order';
import { CheckoutSession } from '../checkout-session';
import { CommerceSellers } from '../commerce-sellers';
import { readAttempt } from './payment-attempt';
import { PaymentFlow } from './payment-flow';
import { GuestCart } from '../guest-cart';
import { StripeSandboxApi } from './stripe-api';
import { demoUsdPerJod, isStripeCheckoutUrl, stripeAttemptKey, stripeDisplayAmount, stripeQuote, stripeReferencePattern } from './stripe-contract';

import { UiEmptyState, UiIcon, UiSteps, UiStickyBar } from '../../../shared/ui';

@Component({
  selector: 'app-payment',
  imports: [DecimalPipe, RouterLink, MoneyPipe, CurrencyNote, UiEmptyState, UiIcon, UiSteps, UiStickyBar],
  templateUrl: './payment.html',
  styleUrl: './payment.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Payment {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly checkout = inject(CheckoutSession);
  private readonly sellers = inject(CommerceSellers);
  private readonly flow = inject(PaymentFlow);
  private readonly stripe = inject(StripeSandboxApi);
  private readonly guestCart = inject(GuestCart);
  private readonly customerId = this.route.snapshot.data['customerId'] as string;
  /** Guest checkout: placing the order asks a signed-out shopper to sign in first. */
  protected readonly guest = !this.customerId;
  private readonly stripeKey = stripeAttemptKey(this.customerId);
  protected readonly stripeReference = signal(this.initialStripeReference());
  protected readonly stripeEnabled = signal(false);
  /** True once the Stripe server was asked; until then the card option shows as loading. */
  protected readonly stripeChecked = signal(false);
  protected readonly stripeBusy = signal('');
  protected readonly stripeUrl = signal('');
  protected readonly stripeReadyTotal = signal<ReturnType<typeof stripeQuote> | null>(null);
  protected readonly rate = demoUsdPerJod;
  protected readonly stripeDisplayAmount = stripeDisplayAmount;
  protected readonly stripeCancelled = signal(false);

  /*
   * Card fields under "Card (Stripe)" (front end only). The values stay in these signals and are never sent,
   * saved or logged: the test payment itself runs on Stripe's checkout page. They only have to look valid.
   */
  protected readonly cardNumber = signal('');
  protected readonly cardExpiry = signal('');
  protected readonly cardCvc = signal('');
  protected readonly cardName = signal('');
  protected readonly cardShowErrors = signal(false);
  protected readonly cardBrand = computed(() => cardBrandOf(this.cardNumber()));
  protected readonly cardErrors = computed(() => {
    const digits = this.cardNumber().replace(/\D/g, '');
    const [mm, yy] = this.cardExpiry().split('/').map((part) => Number(part.trim()));
    const now = new Date();
    const expired = !mm || mm > 12 || yy === undefined || Number.isNaN(yy)
      || 2000 + yy < now.getFullYear() || (2000 + yy === now.getFullYear() && mm < now.getMonth() + 1);
    return {
      number: digits.length < 13 || !luhn(digits) ? 'Enter a valid card number.' : '',
      expiry: expired ? 'Enter a future date as MM / YY.' : '',
      cvc: /^\d{3,4}$/.test(this.cardCvc()) ? '' : 'Enter the 3 or 4 digit code.',
      name: this.cardName().trim().length < 2 ? 'Enter the name on the card.' : '',
    };
  });
  protected readonly cardValid = computed(() => Object.values(this.cardErrors()).every((e) => !e));

  protected typeCardNumber(input: HTMLInputElement): void {
    this.cardNumber.set(input.value.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 '));
    input.value = this.cardNumber();
  }

  protected typeCardExpiry(input: HTMLInputElement): void {
    const digits = input.value.replace(/\D/g, '').slice(0, 4);
    this.cardExpiry.set(digits.length > 2 ? `${digits.slice(0, 2)} / ${digits.slice(2)}` : digits);
    input.value = this.cardExpiry();
  }

  protected typeCardCvc(input: HTMLInputElement): void {
    this.cardCvc.set(input.value.replace(/\D/g, '').slice(0, 4));
    input.value = this.cardCvc();
  }

  /** Fills Stripe's public test card (4242…), which always succeeds in test mode. */
  protected fillTestCard(): void {
    const year = (new Date().getFullYear() + 2) % 100;
    this.cardNumber.set('4242 4242 4242 4242');
    this.cardExpiry.set(`12 / ${String(year).padStart(2, '0')}`);
    this.cardCvc.set('123');
    if (!this.cardName().trim()) this.cardName.set('Test Customer');
  }

  protected readonly attempt = signal(this.customerId ? readAttempt(this.customerId) : null);
  protected readonly summary = computed(() => this.attempt() ?? this.checkout.read(this.customerId));
  protected readonly stripePreview = computed(() => stripeQuote(Math.round((this.summary()?.total ?? 0) * 1000)));
  protected readonly sellerNames = toSignal(toObservable(this.summary).pipe(
    switchMap(summary => this.sellers.readNames(summary?.sellers.map(seller => seller.companyId) ?? [])),
  ), { initialValue: new Map<string, string>() });
  protected readonly processing = this.flow.processing;
  protected readonly method = signal<OrderPayment['method']>(this.attempt()?.method ?? 'mockCard');
  protected readonly simulateFailure = signal(false);
  protected readonly showSimulator = isDevMode();
  protected readonly error = signal('');
  // A payment error appears above the sticky "Try again" bar; bring it into view so the customer sees why.
  private readonly showError = effect(() => {
    if (!this.error()) return;
    requestAnimationFrame(() => document.getElementById('payment-error')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  });
  protected readonly pendingVerification = computed(() =>
    this.attempt()?.sellers.some(seller => seller.progress.status === 'checking') ?? false,
  );
  protected readonly ordersPlaced = computed(() =>
    this.attempt()?.sellers.every(seller => seller.progress.status === 'confirmed') ?? false,
  );
  protected readonly recoveryOnly = computed(() => !!this.attempt() && !this.checkout.read(this.customerId));
  protected readonly actionLabel = computed(() => {
    if (this.pendingVerification()) return 'Check order status';
    if (this.ordersPlaced()) return 'Retry cart update';
    if (this.recoveryOnly()) return 'Recover checkout';
    if (this.guest) return 'Sign in to place order';
    if (this.method() === 'stripeSandbox') return 'Pay by card with Stripe';
    if (this.attempt() || this.error()) return 'Try again';
    return 'Place order';
  });

  ngOnInit(): void {
    if (this.stripeReference()) void this.checkStripe();
    void this.stripe.enabled().then(enabled => {
      this.stripeEnabled.set(enabled);
      this.stripeChecked.set(true);
      // Card payments go through Stripe whenever it runs; the mock card is only the offline fallback.
      if (enabled && !this.attempt() && this.method() === 'mockCard') this.method.set('stripeSandbox');
      // Back from sign-in after "Place order" as a guest: place the order with the chosen method.
      const resume = this.guest ? null : this.guestCart.takeResume();
      if (resume && (resume !== 'stripeSandbox' || enabled)) {
        this.method.set(resume);
        void this.pay();
      }
    });
  }

  protected async pay(reviewRemaining = false): Promise<void> {
    if (this.processing() || this.stripeBusy() || this.stripeReference()) return;

    this.error.set('');
    const method = this.method();
    if (!this.stripeChecked()) return;
    // With Stripe running, a card is never "paid" without it (a mock-card attempt already in progress may finish).
    if (method === 'mockCard' && this.stripeEnabled() && !this.attempt()) { this.method.set('stripeSandbox'); return; }
    if (method === 'stripeSandbox' && !this.attempt() && !this.cardValid()) {
      this.cardShowErrors.set(true);
      requestAnimationFrame(() => (document.querySelector('.card-form [aria-invalid="true"]') as HTMLElement | null)?.focus());
      return;
    }
    if (this.guest) {
      if (method === 'stripeSandbox' && !this.stripeEnabled()) return;
      this.guestCart.rememberPayment(method);
      await this.router.navigate(['/login'], { queryParams: { returnUrl: '/payment' } });
      return;
    }
    if (method === 'stripeSandbox') {
      if (!this.stripeEnabled() || this.attempt()) return;
      const checkout = this.checkout.read(this.customerId);
      if (!checkout) {
        await this.router.navigate(['/checkout'], {
          replaceUrl: true,
          queryParams: { review: 'payment' },
        });
        return;
      }
      const reference = crypto.randomUUID();
      this.rememberStripe(reference);
      await this.processStripe('start');
      return;
    }
    const failed = this.showSimulator && this.simulateFailure();
    this.simulateFailure.set(false);
    const result = await this.flow.submit(this.customerId, method, failed, reviewRemaining);
    if (!result) return;

    if (result.kind === 'confirmation') {
      await this.router.navigate(['/orders/confirmation', result.orderIds[0]], {
        replaceUrl: true,
        queryParams: {
          orderIds: result.orderIds.length > 1 ? result.orderIds : undefined,
          cartReview: result.cartNeedsReview ? '1' : undefined,
        },
      });
    } else if (result.kind === 'checkout') {
      await this.router.navigate(['/checkout'], {
        replaceUrl: true,
        queryParams: {
          review: 'payment',
          completedOrders: result.orderIds.length ? result.orderIds : undefined,
        },
      });
    } else if ('message' in result) {
      this.attempt.set(readAttempt(this.customerId));
      this.error.set(result.message);
    }
  }

  protected async checkStripe(cancel = false): Promise<void> {
    await this.processStripe(cancel ? 'cancel' : 'status');
  }

  private initialStripeReference(): string {
    const returned = this.route.snapshot.queryParamMap.get('stripe');
    const stored = sessionStorage.getItem(this.stripeKey);
    const value = returned || stored || '';
    return stripeReferencePattern.test(value) ? value : '';
  }

  private rememberStripe(reference: string): void {
    sessionStorage.setItem(this.stripeKey, reference);
    this.stripeReference.set(reference);
  }

  private async processStripe(action: 'start' | 'status' | 'cancel'): Promise<void> {
    const reference = this.stripeReference();
    if (!reference || this.stripeBusy()) return;
    this.error.set('');
    this.stripeUrl.set('');
    this.stripeBusy.set(action === 'start' ? 'Opening Stripe Sandbox…' : 'Checking the Stripe payment and orders…');
    try {
      const result = await this.stripe.request(action, reference,
        action === 'start' ? this.checkout.read(this.customerId) ?? undefined : undefined);
      this.rememberStripe(result.reference);
      if (result.kind === 'open') {
        if (!isStripeCheckoutUrl(result.url)) throw new Error('Unverified Stripe address.');
        this.stripeUrl.set(result.url);
        this.stripeReadyTotal.set(result);
        if (action === 'start' && result.reference === reference) window.location.assign(result.url);
        return;
      }
      sessionStorage.removeItem(this.stripeKey);
      this.stripeReference.set('');
      this.stripeReadyTotal.set(null);
      this.checkout.clear();
      if (result.kind === 'complete') {
        await this.router.navigate(['/orders/confirmation', result.orderIds[0]], {
          replaceUrl: true,
          queryParams: {
            orderIds: result.orderIds.length > 1 ? result.orderIds : undefined,
            cartReview: result.cartNeedsReview ? '1' : undefined,
          },
        });
      } else {
        this.stripeCancelled.set(true);
      }
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        this.error.set(error.error?.message || 'Stripe Sandbox could not be reached. Check this attempt again.');
        if (error.status === 404 && typeof error.error?.message === 'string') {
          if (sessionStorage.getItem(this.stripeKey) === reference) sessionStorage.removeItem(this.stripeKey);
          this.stripeReference.set('');
          this.stripeReadyTotal.set(null);
          this.stripeCancelled.set(true);
        }
      } else {
        this.error.set('Stripe Sandbox could not be verified. Check this attempt before paying again.');
      }
    } finally {
      this.stripeBusy.set('');
    }
  }
}

/** Luhn check, so a mistyped card number is caught on the page. */
function luhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

function cardBrandOf(number: string): string {
  const d = number.replace(/\D/g, '');
  if (/^4/.test(d)) return 'VISA';
  if (/^(5[1-5]|2[2-7])/.test(d)) return 'Mastercard';
  if (/^3[47]/.test(d)) return 'AMEX';
  return '';
}
