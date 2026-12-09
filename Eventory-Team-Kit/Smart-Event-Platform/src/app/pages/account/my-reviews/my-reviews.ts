import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import type { Review } from '../../../models/review';
import { AuthService } from '../../../services/auth';
import { ReviewsApi } from '../../../services/reviews-api';
import { ownsReview, reviewsForCustomerUid, updateOwnedReview, deleteOwnedReview } from '../../../services/p6-page-logic';

@Component({
  selector: 'app-my-reviews',
  imports: [FormsModule],
  templateUrl: './my-reviews.html',
  styleUrl: './my-reviews.css',
})
export class MyReviews {
  private readonly auth = inject(AuthService);
  private readonly reviewsApi = inject(ReviewsApi);
  private uid = '';

  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly loaded = signal(false);
  protected readonly reviews = signal<Review[]>([]);
  protected readonly editingId = signal<string | undefined>(undefined);
  protected readonly editingContent = signal('');
  protected readonly deleteCandidate = signal<Review | undefined>(undefined);
  protected readonly actionError = signal('');
  protected readonly successMessage = signal('');
  protected readonly saving = signal(false);

  constructor() {
    void this.load();
  }

  protected startEdit(review: Review): void {
    this.actionError.set('');
    this.successMessage.set('');
    if (!ownsReview(this.uid, review)) {
      this.actionError.set('لا يمكن تعديل مراجعة لا تخص الحساب الحالي.');
      return;
    }
    this.editingId.set(review.id);
    this.editingContent.set(review.review);
  }

  protected cancelEdit(): void {
    this.editingId.set(undefined);
    this.editingContent.set('');
  }

  protected async saveEdit(): Promise<void> {
    const id = this.editingId();
    const content = this.editingContent().trim();
    if (!id || !content) {
      this.actionError.set('اكتب نص المراجعة قبل الحفظ.');
      return;
    }
    const existing = this.reviews().find((review) => review.id === id);
    if (!existing || !ownsReview(this.uid, existing)) {
      this.actionError.set('تعذر التحقق من ملكية المراجعة؛ لم يُرسل أي تعديل.');
      return;
    }
    this.saving.set(true);
    this.actionError.set('');
    this.successMessage.set('');
    try {
      const saved = await updateOwnedReview(this.uid, existing, content, {
        update: (reviewId, patch) => firstValueFrom(this.reviewsApi.update(reviewId, patch)),
        delete: (reviewId) => firstValueFrom(this.reviewsApi.delete(reviewId)),
      });
      this.reviews.update((items) => items.map((item) => item.id === id ? { ...item, ...saved, review: content } : item));
      this.cancelEdit();
      this.successMessage.set('تم حفظ نص المراجعة. لم يتغير التقييم أو نوع الجهة المستهدفة.');
    } catch (error) {
      this.actionError.set(error instanceof Error ? error.message : 'تعذر حفظ المراجعة.');
    } finally {
      this.saving.set(false);
    }
  }

  protected requestDelete(review: Review): void {
    if (!ownsReview(this.uid, review)) {
      this.actionError.set('لا يمكن حذف مراجعة لا تخص الحساب الحالي.');
      return;
    }
    this.actionError.set('');
    this.deleteCandidate.set(review);
  }

  protected cancelDelete(): void {
    this.deleteCandidate.set(undefined);
  }

  protected async confirmDelete(): Promise<void> {
    const candidate = this.deleteCandidate();
    if (!candidate || !ownsReview(this.uid, candidate)) {
      this.actionError.set('تعذر التحقق من ملكية المراجعة؛ لم يُرسل أي حذف.');
      this.deleteCandidate.set(undefined);
      return;
    }
    this.saving.set(true);
    this.actionError.set('');
    this.successMessage.set('');
    try {
      await deleteOwnedReview(this.uid, candidate, {
        update: (reviewId, patch) => firstValueFrom(this.reviewsApi.update(reviewId, patch)),
        delete: (reviewId) => firstValueFrom(this.reviewsApi.delete(reviewId)),
      });
      this.reviews.update((items) => items.filter((item) => item.id !== candidate.id));
      this.deleteCandidate.set(undefined);
      this.successMessage.set('تم حذف مراجعتك.');
    } catch (error) {
      this.actionError.set(error instanceof Error ? error.message : 'تعذر حذف المراجعة.');
    } finally {
      this.saving.set(false);
    }
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(false);
    this.actionError.set('');
    try {
      const user = await this.auth.ready();
      if (!user) throw new Error('سجّل الدخول لعرض مراجعاتك.');
      this.uid = this.auth.currentUid() ?? user.uid;
      if (this.uid !== user.uid) throw new Error('تعذر التحقق من الحساب الحالي.');
      const rows = await firstValueFrom(this.reviewsApi.list({ customerId: this.uid }));
      this.reviews.set(reviewsForCustomerUid(this.uid, rows));
      this.loaded.set(true);
    } catch (error) {
      this.loadError.set(true);
      this.actionError.set(error instanceof Error ? error.message : 'تعذر تحميل المراجعات.');
    } finally {
      this.loading.set(false);
    }
  }
}
