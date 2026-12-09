import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { Review } from '../../../models/review';
import { AuthService } from '../../../services/auth';
import { CompaniesApi } from '../../../services/companies-api';
import { ReviewsApi } from '../../../services/reviews-api';

const targetRoutes: Record<string, string> = {
  product: '/products',
  service: '/services',
  venue: '/venues',
  catering: '/catering',
  company: '/companies',
};
const targetLabels: Record<string, string> = {
  product: 'منتج',
  service: 'خدمة',
  venue: 'قاعة',
  catering: 'ضيافة',
  company: 'شركة',
};

/**
 * Page 40 (P6 Amani). The signed-in customer's reviews from Saif's ReviewsApi (Products API,
 * `reviews`), matched by exact Firebase uid. Edits and deletions go to the same API.
 */
@Component({
  selector: 'app-my-reviews',
  imports: [FormsModule, RouterLink],
  templateUrl: './my-reviews.html',
  styleUrl: './my-reviews.css',
})
export class MyReviews {
  private readonly auth = inject(AuthService);
  private readonly reviewsApi = inject(ReviewsApi);
  private readonly companiesApi = inject(CompaniesApi);

  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly reviews = signal<Review[]>([]);
  protected readonly verifiedCompanyIds = signal<Set<string>>(new Set());
  protected readonly editingId = signal<string | undefined>(undefined);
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
      const ownedReviews = reviews.filter((review) => review.customerId === this.uid);
      this.reviews.set(ownedReviews);
      const companyIds = [...new Set(ownedReviews.filter((review) => review.targetType === 'company' && review.targetId).map((review) => review.targetId))];
      const verified = await Promise.all(companyIds.map(async (id) => {
        try {
          const company = await firstValueFrom(this.companiesApi.getCompanyById(id));
          return company?.id === id && company.status === 'visible' ? id : null;
        } catch {
          return null;
        }
      }));
      this.verifiedCompanyIds.set(new Set(verified.filter((id): id is string => !!id)));
    } catch {
      this.loadError.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  protected targetLink(review: Review): string[] | null {
    const base = targetRoutes[review.targetType];
    if (review.targetType === 'company' && !this.verifiedCompanyIds().has(review.targetId)) return null;
    return base && review.targetId ? [base, review.targetId] : null;
  }

  protected targetLabel(review: Review): string {
    return targetLabels[review.targetType] ?? review.targetType ?? 'عنصر';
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
      this.actionError.set('اكتب نص المراجعة قبل الحفظ.');
      return;
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      this.actionError.set('اختر تقييمًا من 1 إلى 5.');
      return;
    }
    this.saving.set(true);
    try {
      const latest = await firstValueFrom(this.reviewsApi.get(id));
      if (latest.customerId !== this.uid) throw new Error('not owner');
      const saved = await firstValueFrom(this.reviewsApi.update(id, { review: content, rating }));
      this.reviews.update((items) => items.map((item) => (item.id === id ? { ...item, ...saved } : item)));
      this.cancelEdit();
      this.actionMessage.set('تم حفظ المراجعة.');
    } catch {
      this.actionError.set('لم تُحفظ المراجعة. حاول مرة أخرى.');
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
      this.actionMessage.set('تم حذف المراجعة.');
    } catch {
      this.actionError.set('لم تُحذف المراجعة. حاول مرة أخرى.');
    } finally {
      this.deleteCandidate.set(undefined);
      this.saving.set(false);
    }
  }
}
