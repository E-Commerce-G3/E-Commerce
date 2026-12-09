import { NgTemplateOutlet } from '@angular/common';
import { CurrencyNote, MoneyPipe } from '../../../shared/i18n/locale';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { type AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { deliveryStreet, readDeliveryAddress } from '../../../models/delivery';
import { createDeliveryAddressForm, DeliveryAddressFields } from '../../../shared/delivery-address-fields';
import { AuthService } from '../../../services/auth';
import { requireCustomerSession } from '../cart-identity';
import type { CartLine } from '../cart-pricing';
import { CheckoutSession } from '../checkout-session';
import { CommerceCatalog } from '../commerce-catalog';
import { CommerceSellers } from '../commerce-sellers';
import { purchaseQuote, summarizePurchase } from './checkout-pricing';
import { readAttempt } from '../payment/payment-attempt';
import { CheckoutProfile, type SavedAddress } from './checkout-profile';
import { GuestCart } from '../guest-cart';

import { UiEmptyState, UiIcon, UiPhoto, UiSkeletonGrid, UiSteps, UiStickyBar } from '../../../shared/ui';

@Component({
  selector: 'app-checkout',
  imports: [NgTemplateOutlet, ReactiveFormsModule, RouterLink, MoneyPipe, CurrencyNote, UiEmptyState, UiIcon, UiPhoto, UiSkeletonGrid, UiSteps, UiStickyBar, DeliveryAddressFields],
  templateUrl: './checkout.html',
  styleUrl: './checkout.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Checkout {
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly catalog = inject(CommerceCatalog);
  private readonly sellers = inject(CommerceSellers);
  private readonly profiles = inject(CheckoutProfile);
  private readonly session = inject(CheckoutSession);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly guestCart = inject(GuestCart);
  private readonly formBuilder = inject(FormBuilder);
  private readonly customerId = this.route.snapshot.data['customerId'] as string;

  protected readonly completedOrders = this.route.snapshot.queryParamMap.getAll('completedOrders');
  protected readonly needsReview = this.route.snapshot.queryParamMap.get('review') === 'payment';
  /** Guest checkout: signed-out shoppers fill in their details; sign-in comes at "Place order". */
  protected readonly guest = !this.customerId;
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly continuing = signal(false);
  protected readonly message = signal('');
  protected readonly submitted = signal(false);
  protected readonly lines = signal<CartLine[]>([]);
  protected readonly sellerNames = toSignal(toObservable(this.lines).pipe(
    switchMap(lines => this.sellers.readNames(lines.flatMap(line =>
      line.product?.companyId ? [line.product.companyId] : [],
    ))),
  ), { initialValue: new Map<string, string>() });
  protected readonly savedAddresses = signal<SavedAddress[]>([]);
  protected readonly selectedAddress = signal('manual');
  protected readonly failedImages = signal(new Set<string>());
  protected readonly summary = computed(() => summarizePurchase(this.lines()));

  protected readonly contact = this.formBuilder.nonNullable.group({
    fullName: ['', validName],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', validPhone],
  });
  protected readonly delivery = createDeliveryAddressForm(this.formBuilder);

  protected readonly contactFields = [
    { label: 'Full name', control: this.contact.controls.fullName, type: 'text', autocomplete: 'name', message: 'Enter your full name.' },
    { label: 'Email', control: this.contact.controls.email, type: 'email', autocomplete: 'email', message: 'Enter a valid email address.' },
    { label: 'Phone', control: this.contact.controls.phone, type: 'tel', autocomplete: 'tel', message: 'Enter a valid phone number (7–15 digits).' },
  ];

  ngOnInit(): void {
    this.session.clear();
    if (this.customerId && readAttempt(this.customerId)) {
      void this.router.navigate(['/payment'], { replaceUrl: true });
    } else {
      void this.load();
    }
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(false);
    this.message.set('');
    try {
      const lines = await this.readLines();
      this.lines.set(lines);
      if (lines.length && !this.guest) {
        const { addresses, ...contact } = await this.profiles.find(this.customerId);
        this.contact.setValue(contact);
        this.savedAddresses.set(addresses);
        this.useAddress(addresses.length ? '0' : 'manual');
      }
    } catch {
      this.loadError.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  protected markImageUnavailable(url: string): void {
    this.failedImages.update(images => new Set(images).add(url));
  }

  protected async continueToPayment(): Promise<void> {
    if (this.continuing()) return;
    this.submitted.set(true);
    this.message.set('');
    this.session.clear();

    const deliveryAddress = readDeliveryAddress(this.delivery.getRawValue());
    if (this.contact.invalid || this.delivery.invalid || !deliveryAddress) {
      this.delivery.markAllAsTouched();
      this.focusInvalidField();
      return;
    }

    this.continuing.set(true);
    try {
      if (!this.guest) await requireCustomerSession(this.auth, this.customerId);
      const previous = purchaseQuote(this.lines());
      const fresh = await this.readLines();
      if (this.destroyRef.destroyed) return;
      this.lines.set(fresh);
      const summary = this.summary();
      if (!summary.valid) {
        this.message.set('Review the unavailable items in your order before continuing.');
        return;
      }
      if (previous !== purchaseQuote(fresh)) {
        this.message.set('Your cart or prices changed. Review the updated total before continuing.');
        return;
      }

      const contact = this.contact.getRawValue();
      this.session.stage({
        customerId: this.customerId,
        contact: {
          fullName: contact.fullName.trim(),
          email: contact.email,
          phone: normalizePhone(contact.phone),
        },
        address: { line1: deliveryStreet(deliveryAddress), city: deliveryAddress.city, line2: deliveryAddress.instructions },
        deliveryAddress,
        sellers: summary.sellers,
        cartItems: fresh.map(line => ({ ...line.item, cartId: line.cart.id })),
        subtotal: summary.subtotal,
        deliveryFee: summary.deliveryFee,
        total: summary.total,
      });
      if (!(await this.router.navigate(['/payment']))) {
        this.session.clear();
        this.message.set('We couldn’t open payment. Try again.');
      }
    } catch {
      this.session.clear();
      this.message.set('We couldn’t verify your cart. Try again.');
    } finally {
      this.continuing.set(false);
    }
  }

  private readLines(): Promise<CartLine[]> {
    return this.guest ? this.catalog.linesFor(this.guestCart.carts()) : this.catalog.readPurchase(this.customerId);
  }

  protected useAddress(selection: string): void {
    this.selectedAddress.set(selection);
    const saved = this.savedAddresses()[Number(selection)];
    this.delivery.reset({
      street: saved?.line1 ?? '', city: saved?.city ?? '', instructions: saved?.line2 ?? '',
    });
  }

  private focusInvalidField(): void {
    const index = this.contactFields.findIndex(field => field.control.invalid);
    const selector = index >= 0 ? `#contact-${index}` : 'app-delivery-address-fields input[aria-invalid="true"]';
    const field = this.host.nativeElement.querySelector<HTMLInputElement>(selector);
    if (field) field.focus();
    else queueMicrotask(() => this.host.nativeElement.querySelector<HTMLInputElement>(selector)?.focus());
  }
}

function validName(control: AbstractControl) {
  return /\p{L}/u.test(control.value) ? null : { name: true };
}

function validPhone(control: AbstractControl) {
  return /^\+?\d{7,15}$/.test(normalizePhone(control.value)) ? null : { phone: true };
}

function normalizePhone(value: string): string {
  return value.trim().replace(/[\s()-]/g, '');
}
