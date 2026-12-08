import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { ApiNotConfiguredError, notConfigured } from '../../../services/mockapi';
import { MAX_TEXT } from '../../company/company-manage-products/product-options';
import { Reveal } from '../../saif-reveal';

interface ContactMessage {
  name: string;
  email: string;
  subject: string;
  message: string;
  date: string; // ISO
}

// Page 03 — Contact Us. Owner: P4 — Saif. Task: SAI-11 in tasks/saif.md.
// `contactMessages` is Ruaa's resource and its service does not exist yet (RUA-01), so `send` fails
// with "not configured". Replace its body with a call to Ruaa's service.
@Component({
  selector: 'app-contact',
  imports: [ReactiveFormsModule, Reveal],
  templateUrl: './contact.html',
  styleUrls: ['../../saif-ui.css', '../../saif-motion.css', './contact.css'],
})
export class Contact {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);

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
        error: (error: unknown) => {
          this.error.set(
            error instanceof ApiNotConfiguredError
              ? 'Messages cannot be sent yet. Your text is still here.'
              : 'Your message was not sent. Try again.',
          );
          this.status.set('idle');
        },
      });
  }

  private send(_message: ContactMessage): Observable<unknown> {
    return notConfigured('admin');
  }
}
