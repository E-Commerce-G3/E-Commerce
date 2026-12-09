import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

interface ReviewPreview {
  id: string;
  content: string;
}

@Component({
  selector: 'app-my-reviews',
  imports: [FormsModule],
  templateUrl: './my-reviews.html',
  styleUrl: './my-reviews.css',
})
export class MyReviews {
  protected readonly loading = signal(false);
  protected readonly loadError = signal(false);
  protected readonly reviews = signal<ReviewPreview[]>([
    { id: 'review-ui-preview', content: 'معاينة واجهة فقط — لا تمثل مراجعة مستخدم ولا تُحفظ في API.' },
  ]);
  protected readonly editingId = signal<string | undefined>(undefined);
  protected readonly editingContent = signal('');
  protected readonly deleteCandidate = signal<ReviewPreview | undefined>(undefined);
  protected readonly actionError = signal('');

  protected startEdit(review: ReviewPreview): void {
    this.actionError.set('');
    this.editingId.set(review.id);
    this.editingContent.set(review.content);
  }

  protected cancelEdit(): void {
    this.editingId.set(undefined);
    this.editingContent.set('');
  }

  protected saveEdit(): void {
    const id = this.editingId();
    const content = this.editingContent().trim();
    if (!id || !content) {
      this.actionError.set('اكتب نصًا قبل حفظ معاينة الواجهة.');
      return;
    }

    this.reviews.update((items) => items.map((item) => item.id === id ? { ...item, content } : item));
    this.cancelEdit();
  }

  protected requestDelete(review: ReviewPreview): void {
    this.deleteCandidate.set(review);
  }

  protected cancelDelete(): void {
    this.deleteCandidate.set(undefined);
  }

  protected confirmDelete(): void {
    const id = this.deleteCandidate()?.id;
    if (id) this.reviews.update((items) => items.filter((item) => item.id !== id));
    this.deleteCandidate.set(undefined);
  }
}
