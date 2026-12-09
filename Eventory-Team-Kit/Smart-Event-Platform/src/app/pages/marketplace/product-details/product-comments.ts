import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../../services/auth';
import { Observable, switchMap, tap } from 'rxjs';
import { ProductComment } from '../../../models/comment';
import { CommentsApi } from '../../../services/comments-api';
import { MAX_TEXT } from '../../company/company-manage-products/product-options';

// TBD (team decision): `reactions` is read as the list of uids who liked the comment.
function likes(comment: ProductComment): string[] {
  return Array.isArray(comment.reactions) ? (comment.reactions as string[]) : [];
}

// SAI-05 — comments, one level of replies, and likes. Deleting comments is an open team decision.
@Component({
  selector: 'app-product-comments',
  imports: [NgTemplateOutlet],
  templateUrl: './product-comments.html',
  styleUrls: ['../../saif-ui.css', '../../saif-motion.css', './engagement.css'],
})
export class ProductComments implements OnInit {
  readonly productId = input.required<string>();

  private readonly api = inject(CommentsApi);
  private readonly destroyRef = inject(DestroyRef);

  // TBD: the signed-in uid comes from Abdallah's auth service; null means guest.
  private readonly auth = inject(AuthService);
  /** The signed-in uid from Abdallah's AuthService; null for a guest (actions then ask to sign in). */
  protected get customerId(): string | null {
    return this.auth.currentUid();
  }
  protected readonly maxText = MAX_TEXT;
  protected readonly likes = likes;

  protected readonly state = signal<'loading' | 'error' | 'ready'>('loading');
  private readonly comments = signal<ProductComment[]>([]);
  protected readonly text = signal('');
  protected readonly replyText = signal('');
  protected readonly replyTo = signal('');
  protected readonly busy = signal(false);
  protected readonly message = signal('');

  protected readonly threads = computed(() => {
    const all = this.comments();
    const roots = all.filter((c) => !c.parentCommentId);
    return roots.map((root) => ({
      root,
      replies: all.filter((c) => c.parentCommentId === root.id),
    }));
  });
  /** Replies whose parent no longer exists. */
  protected readonly orphans = computed(() => {
    const ids = new Set(this.comments().map((c) => c.id));
    return this.comments().filter((c) => c.parentCommentId && !ids.has(c.parentCommentId));
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.api
      .listForProduct(this.productId())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (comments) => {
          this.comments.set(comments);
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  protected openReply(id: string): void {
    this.replyTo.set(this.replyTo() === id ? '' : id);
    this.replyText.set('');
    this.message.set('');
  }

  protected post(event: Event, parentCommentId = ''): void {
    event.preventDefault();
    const field = parentCommentId ? this.replyText : this.text;
    const comment = field().trim();
    const customerId = this.customerId;
    if (!customerId || !comment || comment.length > MAX_TEXT) return;
    const create = () =>
      this.api.create({
        productId: this.productId(),
        customerId,
        comment,
        parentCommentId,
        reactions: [],
      });
    const request = parentCommentId ? this.withFresh(parentCommentId, create) : create();
    this.run(request, (created) => {
      this.comments.update((list) => [...list, created]);
      field.set('');
      this.replyTo.set('');
    });
  }

  protected toggleLike(id: string): void {
    const uid = this.customerId;
    if (!uid) return;
    const request = this.withFresh(id, (fresh) => {
      const current = likes(fresh);
      return this.api.update(id, {
        reactions: current.includes(uid) ? current.filter((u) => u !== uid) : [...current, uid],
      });
    });
    this.run(request, (updated) =>
      this.comments.update((list) => list.map((c) => (c.id === updated.id ? updated : c))),
    );
  }

  /** Reloads the list first, so nothing is written against a comment that was removed. */
  private withFresh(
    id: string,
    action: (fresh: ProductComment) => Observable<ProductComment>,
  ): Observable<ProductComment> {
    return this.api.listForProduct(this.productId()).pipe(
      tap((list) => this.comments.set(list)),
      switchMap((list) => {
        const fresh = list.find((c) => c.id === id);
        if (!fresh) throw new Error('removed');
        return action(fresh);
      }),
    );
  }

  private run(request: Observable<ProductComment>, done: (c: ProductComment) => void): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.message.set('');
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (comment) => {
        done(comment);
        this.busy.set(false);
      },
      error: (error: Error) => {
        this.message.set(
          error.message === 'removed'
            ? 'That comment was removed.'
            : 'Your change was not saved. Try again.',
        );
        this.busy.set(false);
      },
    });
  }
}
