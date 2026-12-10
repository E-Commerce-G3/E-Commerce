import { toSignal } from '@angular/core/rxjs-interop';
import { Component, ElementRef, OnChanges, computed, inject, input, output, signal, viewChild } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { NewProduct, Product } from '../../../../models/product';
import type { Company } from '../../../../models/company';
import { RouterLink } from '@angular/router';
import { availabilityWindow } from '../../../../services/product-availability';
import { todayIso } from '../../../../services/rental-rules';
import { CONDITIONS, OFFER_TYPES } from '../product-options';
import { MarketplaceDirectory, categoriesOfType } from '../../../marketplace/marketplace-directory';
import type { SellerDraft } from '../../../../services/ai-api.b';
import { ProductAi } from '../product-ai/product-ai';

const lines = (text: string) =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

// A full web link, or one of the app's own pictures (/images/...).
const imageUrls = (c: AbstractControl<string>): ValidationErrors | null =>
  lines(c.value).every((l) => /^(https?:\/\/|\/images\/)\S+$/i.test(l)) ? null : { url: true };

/** Links to the app's own pictures on a dev address (localhost:4200/images/x.jpg) are saved as /images/x.jpg, so they work on any address. */
const portableImage = (url: string) =>
  url.replace(/^https?:\/\/(?:localhost|127\.0\.0\.1|[\w-]+\.localhost)(?::\d+)?(?=\/images\/)/i, '');

const wholeNumber = (c: AbstractControl): ValidationErrors | null =>
  c.value === null || Number.isInteger(c.value) ? null : { integer: true };

const notBlank = (c: AbstractControl<string>): ValidationErrors | null =>
  c.value.trim() ? null : { required: true };

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const isoDate = (c: AbstractControl<string>): ValidationErrors | null =>
  !c.value || ISO_DATE.test(c.value) ? null : { date: true };

// TBD (team decision): `specifications` is stored as { key: value }, `availability` as { available }.
const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

@Component({
  selector: 'app-product-form',
  imports: [ReactiveFormsModule, RouterLink, ProductAi],
  templateUrl: './product-form.html',
  styleUrls: ['../../dashboard.css', './product-form.css'],
})
export class ProductForm implements OnChanges {
  /** The product being edited, or null to create one. */
  readonly product = input<Product | null>(null);
  readonly saving = input(false);
  readonly deliveryPartners = input<Company[]>([]);
  /** The signed-in company's id, given by the page; saving a new product needs it. */
  readonly companyId = input('');
  readonly saved = output<NewProduct>();
  readonly cancelled = output<void>();

  protected readonly offerTypes = OFFER_TYPES;
  protected readonly conditions = CONDITIONS;
  // Ruaa's product categories (RUA-02); empty while loading or when the API fails.
  private readonly directory = inject(MarketplaceDirectory);
  private readonly allCategories = toSignal(this.directory.freshCategories$, { initialValue: null });
  protected readonly categories = computed(() => categoriesOfType(this.allCategories() ?? [], 'product'));
  protected readonly categoriesFailed = this.directory.categoriesFailed;
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly fb = inject(NonNullableFormBuilder);
  private price = () => this.fb.control(0, [Validators.required, Validators.min(0)]);
  protected readonly form = this.fb.group({
    name: ['', notBlank],
    categoryId: ['', Validators.required],
    deliveryProviderId: ['', Validators.required],
    description: [''],
    offerType: ['both', Validators.required],
    salePrice: this.price(),
    dailyRentalPrice: this.price(),
    weeklyRentalPrice: this.price(),
    quantity: [1, [Validators.required, Validators.min(0), wholeNumber]],
    condition: ['new'],
    images: ['', imageUrls],
    specifications: [''],
    available: [true],
    // Integration 2026-12-09: the first (required) and last (optional) day the product can be
    // bought or rented, stored in `availability` (src/app/services/product-availability.ts).
    availableFrom: [todayIso(), [Validators.required, isoDate]],
    availableUntil: ['', isoDate],
    rentalTerms: [''],
    deliveryTerms: [''],
    returnTerms: [''],
    additionalFees: [''],
  });

  ngOnChanges(changes: { product?: unknown }): void {
    if (!changes.product) return;
    const p = this.product();
    this.form.reset();
    this.draftCategory.set('');
    if (p) {
      this.form.patchValue({
        ...p,
        deliveryProviderId: this.deliveryPartners().some(partner => partner.id === p.deliveryProviderId)
          ? p.deliveryProviderId! : '',
        images: (p.images ?? []).join('\n'),
        specifications: isPlainObject(p.specifications)
          ? Object.entries(p.specifications)
              .map(([k, v]) => `${k}: ${v}`)
              .join('\n')
          : '',
        available: !(isPlainObject(p.availability) && p.availability['available'] === false),
        // Older products have no dates: they have been available already, so start from today.
        availableFrom: availabilityWindow(p).from ?? todayIso(),
        availableUntil: availabilityWindow(p).until ?? '',
      });
    } else {
      this.form.patchValue({ availableFrom: todayIso() });
    }
    setTimeout(() => this.nameInput()?.nativeElement.focus());
  }

  /** The AI's category name when its id is not one of the product categories. */
  protected readonly draftCategory = signal('');

  /**
   * AI Seller Assistant (brief 9): puts the draft into the form for review; nothing is saved here.
   * Only a real product category id is used: never a name or a fallback (AGENTS.md).
   */
  protected applyDraft(d: SellerDraft): void {
    const known = this.categories().some((c) => c.id === d.categoryId);
    this.draftCategory.set(known ? '' : d.category || 'unknown');
    const specs = Object.entries(d.specifications ?? {})
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n');
    const keywords = d.keywords?.length ? `\nTags: ${d.keywords.join(', ')}` : '';
    this.form.patchValue({
      name: d.name,
      description: d.description + keywords,
      categoryId: known ? d.categoryId : '',
      offerType: d.offerType,
      condition: d.condition,
      salePrice: d.offerType === 'rent' ? 0 : d.pricing.salePrice,
      dailyRentalPrice: d.offerType === 'sale' ? 0 : d.pricing.dailyRentalPrice,
      weeklyRentalPrice: d.offerType === 'sale' ? 0 : d.pricing.weeklyRentalPrice,
      specifications: specs,
    });
    this.form.markAllAsTouched();
  }

  protected get sells(): boolean {
    return this.form.controls.offerType.value !== 'rent';
  }

  protected get rents(): boolean {
    return this.form.controls.offerType.value !== 'sale';
  }

  protected invalid(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.invalid && control.touched;
  }

  protected submit(): void {
    // Prices of an offer type that is not selected are stored as 0, so they can't block saving.
    const c = this.form.controls;
    if (!this.sells) c.salePrice.setValue(0);
    if (!this.rents) {
      c.dailyRentalPrice.setValue(0);
      c.weeklyRentalPrice.setValue(0);
    }
    // A product on offer needs a real price: 0 would list it for free or make it impossible to rent.
    // The weekly price is optional (0 = charge daily); rental-rules.ts needs a daily price.
    if (this.sells && !(c.salePrice.value > 0)) c.salePrice.setErrors({ min: true });
    if (this.rents && !(c.dailyRentalPrice.value > 0)) c.dailyRentalPrice.setErrors({ min: true });
    const from = c.availableFrom.value;
    const until = c.availableUntil.value;
    if (from && until && until < from) c.availableUntil.setErrors({ beforeStart: true });
    // A saved product can reference a category that was removed or is not a product category.
    if (this.allCategories() && !this.categories().some((cat) => cat.id === c.categoryId.value)) {
      c.categoryId.setErrors({ unknownCategory: true });
    }
    if (!this.deliveryPartners().some(partner => partner.id === c.deliveryProviderId.value)) {
      c.deliveryProviderId.setErrors({ invalidPartner: true });
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      // The first error may be far down the sheet: bring it into view so Save doesn't look dead.
      setTimeout(() => {
        const field = this.host.nativeElement.querySelector<HTMLElement>('.field.invalid');
        field?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        field?.querySelector<HTMLElement>('input, select, textarea')?.focus({ preventScroll: true });
      });
      return;
    }
    const { images, specifications, available, availableFrom, availableUntil, name, ...rest } =
      this.form.getRawValue();
    const original = this.product();
    const companyId = original?.companyId ?? this.companyId();
    if (!companyId) return; // the page doesn't open the form without a linked company
    const specs = Object.fromEntries(
      lines(specifications).map((line) => {
        const [key, ...value] = line.split(':');
        return [key.trim(), value.join(':').trim()];
      }),
    );
    this.saved.emit({
      ...rest,
      name: name.trim(),
      companyId,
      images: lines(images).map(portableImage),
      specifications: specs,
      availability: { available, availableFrom, availableUntil: availableUntil || null },
    });
  }
}
