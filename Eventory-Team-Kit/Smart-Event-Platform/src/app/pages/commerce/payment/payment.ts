import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, isDevMode, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import type { MockPayment } from '../../../models/order';
import { cartTestParams, getCartTestUid } from '../cart-identity';
import { CheckoutSession } from '../checkout-session';
import { CommerceSellers } from '../commerce-sellers';
import { readAttempt } from './payment-attempt';
import { PaymentFlow } from './payment-flow';

@Component({
  selector: 'app-payment',
  imports: [DecimalPipe, RouterLink],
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
  private readonly customerId = getCartTestUid(this.route.snapshot.queryParamMap.get('cartTestUid'));

  protected readonly testParams = cartTestParams(this.customerId);
  protected readonly attempt = signal(readAttempt(this.customerId));
  protected readonly summary = computed(() => this.attempt() ?? this.checkout.read(this.customerId));
  protected readonly sellerNames = toSignal(toObservable(this.summary).pipe(
    switchMap(summary => this.sellers.readNames(summary?.sellers.map(seller => seller.companyId) ?? [])),
  ), { initialValue: new Map<string, string>() });
  protected readonly processing = this.flow.processing;
  protected readonly method = signal<MockPayment['method']>(this.attempt()?.method ?? 'mockCard');
  protected readonly simulateFailure = signal(false);
  protected readonly showSimulator = isDevMode();
  protected readonly error = signal('');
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
    if (this.attempt() || this.error()) return 'Try again';
    return 'Place order';
  });

  protected async pay(reviewRemaining = false): Promise<void> {
    if (this.processing()) return;

    this.error.set('');
    const failed = this.showSimulator && this.simulateFailure();
    this.simulateFailure.set(false);
    const result = await this.flow.submit(this.customerId, this.method(), failed, reviewRemaining);
    if (!result) return;

    if (result.kind === 'confirmation') {
      await this.router.navigate(['/orders/confirmation', result.orderIds[0]], {
        replaceUrl: true,
        queryParams: {
          ...this.testParams,
          orderIds: result.orderIds.length > 1 ? result.orderIds : undefined,
          cartReview: result.cartNeedsReview ? '1' : undefined,
        },
      });
    } else if (result.kind === 'checkout') {
      await this.router.navigate(['/checkout'], {
        replaceUrl: true,
        queryParams: {
          ...this.testParams,
          review: 'payment',
          completedOrders: result.orderIds.length ? result.orderIds : undefined,
        },
      });
    } else if ('message' in result) {
      this.attempt.set(readAttempt(this.customerId));
      this.error.set(result.message);
    }
  }
}
