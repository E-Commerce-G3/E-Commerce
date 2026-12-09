import { UiEmptyState, UiIcon, UiPageHeader, UiSheet } from '../../../shared/ui';
import { computed, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { Review } from '../../../models/review';
import { AuthService } from '../../../services/auth';
import { ReviewsApi } from '../../../services/reviews-api';

const targetRoutes: Record<string, string> = {
  product: '/products',
  service: '/services',
  venue: '/venues',
  catering: '/catering',
  company: '/companies',
};
const targetLabels: Record<string, string> = {
  product: 'Product',
  service: 'Service',
  venue: 'Venue',
  catering: 'Catering',
  company: 'Company',
};

/**
 * Page 40 (P6 Amani). The signed-in customer's reviews from Saif's ReviewsApi (Products API,
 * `reviews`), matched by exact Firebase uid. Edits and deletions go to the same API.
 */
@Component({
  selector: 'app-my-reviews',
  imports: [FormsModule, RouterLink, UiPageHeader, UiIcon, UiSheet, UiEmptyState],
  templateUrl: './my-reviews.html',
  styleUrls: ['../account.css', './my-reviews.css'],
})
export class MyReviews {
  private readonly auth = inject(AuthService);
  private readonly reviewsApi = inject(ReviewsApi);

  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly reviews = signal<Review[]>([]);
  protected readonly editingId = signal<string | undefined>(undefined);
  /** View-only: the review open in the edit sheet. */
  protected readonly editingReview = computed(() => this.reviews().find((r) => r.id === this.editingId()) ?? null);
  protected readonly editingContent = signal('');
  protected readonly editingRating = signal(5);
  protected readonly deleteCandidate = signal<Review | undefined>(undefined);
  protected readonly saving = signal(false);
  protected readonly actionError = signal('');
  protected readonly actionMessage = signal('');
  protected readonly ratings = [5, 4, 3, 2, 1];
  private uid = '';

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(false);
    try {
      this.uid = (await this.auth.ready())?.uid ?? '';
      if (!this.uid) throw new Error('signed out');
      const reviews = await firstValueFrom(this.reviewsApi.list({ customerId: this.uid }));
      this.reviews.set(reviews.filter((review) => review.customerId === this.uid));
    } catch {
      this.loadError.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  protected targetLink(review: Review): string[] | null {
    const base = targetRoutes[review.targetType];
    return base && review.targetId ? [base, review.targetId] : null;
  }

  protected targetLabel(review: Review): string {
    return targetLabels[review.targetType] ?? review.targetType ?? 'Item';
  }

  protected stars(rating: number): string {
    const value = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
    return '★'.repeat(value) + '☆'.repeat(5 - value);
  }

  protected startEdit(review: Review): void {
    this.actionError.set('');
    this.actionMessage.set('');
    this.editingId.set(review.id);
    this.editingContent.set(review.review);
    this.editingRating.set(Number(review.rating) || 5);
  }

  protected cancelEdit(): void {
    this.editingId.set(undefined);
    this.editingContent.set('');
  }

  protected async saveEdit(): Promise<void> {
    const id = this.editingId();
    const content = this.editingContent().trim();
    const rating = Number(this.editingRating());
    if (!id || !content) {
      this.actionError.set('Write your review before saving.');
      return;
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      this.actionError.set('Choose a rating from 1 to 5.');
      return;
    }
    this.saving.set(true);
    try {
      const latest = await firstValueFrom(this.reviewsApi.get(id));
      if (latest.customerId !== this.uid) throw new Error('not owner');
      const saved = await firstValueFrom(this.reviewsApi.update(id, { review: content, rating }));
      this.reviews.update((items) => items.map((item) => (item.id === id ? { ...item, ...saved } : item)));
      this.cancelEdit();
      this.actionMessage.set('Review saved.');
    } catch {
      this.actionError.set('The review wasn\'t saved. Try again.');
    } finally {
      this.saving.set(false);
    }
  }

  protected requestDelete(review: Review): void {
    this.deleteCandidate.set(review);
  }

  protected cancelDelete(): void {
    if (!this.saving()) this.deleteCandidate.set(undefined);
  }

  protected async confirmDelete(): Promise<void> {
    const target = this.deleteCandidate();
    if (!target || target.customerId !== this.uid) return;
    this.saving.set(true);
    try {
      await firstValueFrom(this.reviewsApi.delete(target.id));
      this.reviews.update((items) => items.filter((item) => item.id !== target.id));
      this.actionMessage.set('Review deleted.');
    } catch {
      this.actionError.set('The review wasn\'t deleted. Try again.');
    } finally {
      this.deleteCandidate.set(undefined);
      this.saving.set(false);
    }
  }
}
