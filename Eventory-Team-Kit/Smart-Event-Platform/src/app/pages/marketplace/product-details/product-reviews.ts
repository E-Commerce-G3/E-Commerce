import { Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../../services/auth';
import { Review } from '../../../models/review';
import { ReviewsApi, averageRating } from '../../../services/reviews-api';
import { UiRatingSummary } from '../../../shared/ui';
import {
  MAX_RATING,
  MAX_TEXT,
  PRODUCT_TARGET_TYPE,
} from '../../company/company-manage-products/product-options';

// SAI-05 — rating summary, written reviews and the review form.
// Also used for services, venues, catering and companies through `targetType` (2026-12-09, brief 3.3).
@Component({
  selector: 'app-product-reviews',
  imports: [UiRatingSummary],
  templateUrl: './product-reviews.html',
  styleUrl: './engagement.css',
})
export class ProductReviews implements OnInit {
  readonly productId = input.required<string>();
  /** Review target type: product (default), service, venue, catering or company. */
  readonly targetType = input<string>(PRODUCT_TARGET_TYPE);

  private readonly api = inject(ReviewsApi);
  private readonly destroyRef = inject(DestroyRef);

  // TBD: the signed-in uid comes from Abdallah's auth service; null means guest.
  private readonly auth = inject(AuthService);
  /** The signed-in uid from Abdallah's AuthService; null for a guest (actions then ask to sign in). */
  protected get customerId(): string | null {
    return this.auth.currentUid();
  }
  protected readonly maxText = MAX_TEXT;
  protected readonly ratings = Array.from({ length: MAX_RATING }, (_, i) => MAX_RATING - i);

  protected readonly state = signal<'loading' | 'error' | 'ready'>('loading');
  protected readonly reviews = signal<Review[]>([]);
  protected readonly average = computed(() => averageRating(this.reviews()));
  /** Redesign v2 (view only): review counts for 5, 4, 3, 2 and 1 stars, from the loaded reviews. */
  protected readonly bars = computed(() =>
    this.ratings.map((stars) => this.reviews().filter((r) => Math.round(Number(r.rating)) === stars).length),
  );
  /** Redesign v2 (view only): the review form opens from a "Write a review" button. */
  protected readonly writing = signal(false);
  protected readonly rating = signal(0);
  protected readonly text = signal('');
  protected readonly submitted = signal(false);
  protected readonly busy = signal(false);
  protected readonly postError = signal('');

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.api
      .list({ targetId: this.productId(), targetType: this.targetType() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (reviews) => {
          this.reviews.set([...reviews].reverse());
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.submitted.set(true);
    const review = this.text().trim();
    const rating = this.rating();
    if (!this.customerId || this.busy() || !rating || !review || review.length > MAX_TEXT) return;
    this.busy.set(true);
    this.postError.set('');
    this.api
      .create({
        customerId: this.customerId,
        targetId: this.productId(),
        targetType: this.targetType(),
        rating,
        review,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (created) => {
          this.reviews.update((list) => [created, ...list]);
          this.rating.set(0);
          this.text.set('');
          this.submitted.set(false);
          this.busy.set(false);
        },
        error: () => {
          this.postError.set('Your review was not posted. Try again.');
          this.busy.set(false);
        },
      });
  }
}
