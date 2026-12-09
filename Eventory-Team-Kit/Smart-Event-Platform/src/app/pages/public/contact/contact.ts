import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, from, switchMap } from 'rxjs';
import type { ContactMessage } from '../../../models/contact-message';
import type { AiChatTurn } from '../../../services/ai-api';
import { AiApiA } from '../../../services/ai-api.a';
import { AiActions } from '../../../shared/ai/ai-actions';
import { AiChat } from '../../../shared/ai/ai-chat';
import { SUPPORT_STARTERS } from '../../ai/a/customer-support/customer-support';
import { ContactMessageService } from '../../../services/contact-messages-api';
import { MAX_TEXT } from '../../company/company-manage-products/product-options';
import { Reveal } from '../../saif-reveal';

// Page 03 — Contact Us. Owner: P4 — Saif. Task: SAI-11 in tasks/saif.md.
// Messages are saved in Ruaa's `contactMessages` through her ContactMessageService (RUA-01).
@Component({
  selector: 'app-contact',
  imports: [ReactiveFormsModule, Reveal, AiChat],
  templateUrl: './contact.html',
  styleUrls: ['../../saif-ui.css', '../../saif-motion.css', '../../saif-ai.css', './contact.css'],
})
export class Contact {
  // AI Customer Support (brief feature 14). Signed in, it also reads the customer's own
  // orders, rentals and bookings (the uid goes to the AI server, never the key).
  private readonly aiApi = inject(AiApiA);
  private readonly aiActions = inject(AiActions);
  protected readonly starters = SUPPORT_STARTERS;
  protected readonly signedIn = signal(true);
  protected readonly askSupport = (messages: AiChatTurn[]) =>
    from(this.aiActions.uid()).pipe(switchMap((uid) => this.aiApi.customerSupport(messages, uid)));

  constructor() {
    void this.aiActions.uid().then((uid) => this.signedIn.set(!!uid));
  }

  private readonly fb = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly contactMessages = inject(ContactMessageService);

  protected readonly maxText = MAX_TEXT;
  private text = (max: number) =>
    this.fb.control('', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(max)]);

  protected readonly form = this.fb.group({
    name: this.text(100),
    email: this.fb.control('', [
      Validators.required,
      // Validators.email accepts addresses without a domain ending.
      Validators.pattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
    ]),
    subject: this.text(100),
    message: this.text(MAX_TEXT),
  });

  protected readonly status = signal<'idle' | 'sending' | 'sent'>('idle');
  protected readonly error = signal('');

  protected readonly faqs = [
    {
      q: 'Is the payment real?',
      a: 'No. Payments on Eventory are simulated and no money is charged.',
    },
    {
      q: 'Can I rent equipment instead of buying it?',
      a: 'Yes, when a company offers the product for rent. The product page shows daily and weekly prices.',
    },
    {
      q: 'How do companies and service providers join?',
      a: 'They register for an account, and an administrator approves it before it can be used.',
    },
  ];

  protected invalid(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.touched && control.invalid;
  }

  protected submit(): void {
    if (this.status() === 'sending') return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const value = this.form.getRawValue();
    this.status.set('sending');
    this.error.set('');
    this.send({
      name: value.name.trim(),
      email: value.email.trim(),
      subject: value.subject.trim(),
      message: value.message.trim(),
      date: new Date().toISOString(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.form.reset();
          this.status.set('sent');
        },
        error: () => {
          this.error.set('Your message was not sent. Your text is still here; try again.');
          this.status.set('idle');
        },
      });
  }

  private send(message: Omit<ContactMessage, 'id'>): Observable<unknown> {
    return this.contactMessages.addContactMessage(message);
  }
}
