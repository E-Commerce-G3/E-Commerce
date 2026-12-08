import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { type AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { OrderAddress } from '../../../models/order';
import { CartsApi } from '../../../services/carts-api';
import { cartTestParams, getCartTestUid } from '../cart-identity';
import { buildLine, type CartLine } from '../cart-pricing';
import { CheckoutSession } from '../checkout-session';
import { CommerceCatalog } from '../commerce-catalog';
import { purchaseQuote, summarizePurchase } from './checkout-pricing';
import { CheckoutProfile, type SavedAddress } from './checkout-profile';

@Component({
  selector: 'app-checkout',
  imports: [DecimalPipe, NgTemplateOutlet, ReactiveFormsModule, RouterLink],
  templateUrl: './checkout.html',
  styleUrl: './checkout.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Checkout {
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly cartsApi = inject(CartsApi);
  private readonly catalog = inject(CommerceCatalog);
  private readonly profiles = inject(CheckoutProfile);
  private readonly session = inject(CheckoutSession);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly formBuilder = inject(FormBuilder).nonNullable;
  private readonly customerId = getCartTestUid(this.route.snapshot.queryParamMap.get('cartTestUid'));

  protected readonly testParams = cartTestParams(this.customerId);
  protected readonly needsSignIn = !this.customerId;
  protected readonly loading = signal(!!this.customerId);
  protected readonly loadError = signal(false);
  protected readonly continuing = signal(false);
  protected readonly message = signal('');
  protected readonly submitted = signal(false);
  protected readonly lines = signal<CartLine[]>([]);
  protected readonly savedAddresses = signal<SavedAddress[]>([]);
  protected readonly selectedAddress = signal('manual');
  protected readonly failedImages = signal(new Set<string>());
  protected readonly summary = computed(() => summarizePurchase(this.lines()));

  protected readonly contact = this.formBuilder.group({
    fullName: ['', validName],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', validPhone],
  });
  protected readonly delivery = this.formBuilder.group({
    line1: ['', requiredText],
    city: ['', requiredText],
    line2: '',
  });

  protected readonly contactFields = [
    { label: 'Full name', control: this.contact.controls.fullName, type: 'text', autocomplete: 'name', message: 'Enter your full name.' },
    { label: 'Email', control: this.contact.controls.email, type: 'email', autocomplete: 'email', message: 'Enter a valid email address.' },
    { label: 'Phone', control: this.contact.controls.phone, type: 'tel', autocomplete: 'tel', message: 'Enter a valid phone number (7–15 digits).' },
  ];

  protected readonly deliveryFields = [
    { label: 'Street address', control: this.delivery.controls.line1, type: 'text', autocomplete: 'shipping address-line1', message: 'Enter your street address.' },
    { label: 'City', control: this.delivery.controls.city, type: 'text', autocomplete: 'shipping address-level2', message: 'Enter your city.' },
    { label: 'Apartment, unit or floor (optional)', control: this.delivery.controls.line2, type: 'text', autocomplete: 'shipping address-line2', message: '' },
  ];

  ngOnInit(): void {
    this.session.clear();
    if (this.customerId) void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(false);
    this.message.set('');
    try {
      const lines = await this.readPurchase();
      this.lines.set(lines);
      if (lines.length) {
        const { addresses, ...contact } = await this.profiles.find(this.customerId);
        this.contact.setValue(contact);
        this.savedAddresses.set(addresses);
        this.selectedAddress.set(addresses.length ? '0' : 'manual');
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

    const address = this.getDeliveryAddress();
    if (this.contact.invalid || !address) {
      this.focusInvalidField();
      return;
    }

    this.continuing.set(true);
    try {
      const previous = purchaseQuote(this.lines());
      const fresh = await this.readPurchase();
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
        address,
        sellers: summary.sellers,
        cartItems: fresh.map(line => ({ ...line.item, cartId: line.cart.id })),
        subtotal: summary.subtotal,
        deliveryFee: summary.deliveryFee,
        total: summary.total,
      });
      if (!(await this.router.navigate(['/payment'], { queryParams: this.testParams }))) {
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

  private async readPurchase(): Promise<CartLine[]> {
    const carts = (await firstValueFrom(this.cartsApi.listByCustomer(this.customerId)))
      .filter(cart => cart.type === 'sale');
    const products = await this.catalog.readFor(carts);
    return carts.flatMap(cart =>
      cart.items.map(item => buildLine(cart, item, carts, products.get(item.productId))),
    );
  }

  private focusInvalidField(): void {
    const contactIndex = this.contactFields.findIndex(field => field.control.invalid);
    const deliveryIndex = this.deliveryFields.findIndex(field => field.control.invalid);
    const inputId = contactIndex >= 0 ? `contact-${contactIndex}` : `delivery-${deliveryIndex}`;
    this.host.nativeElement.querySelector<HTMLInputElement>(`#${inputId}`)?.focus();
  }

  private getDeliveryAddress(): OrderAddress | null {
    const selection = this.selectedAddress();
    if (selection !== 'manual') {
      const saved = this.savedAddresses()[Number(selection)];
      return saved ? { line1: saved.line1, city: saved.city, line2: saved.line2 } : null;
    }
    if (this.delivery.invalid) return null;
    const address = this.delivery.getRawValue();
    return { line1: address.line1.trim(), city: address.city.trim(), line2: address.line2.trim() || undefined };
  }
}

function requiredText(control: AbstractControl) {
  return control.value.trim() ? null : { required: true };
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
