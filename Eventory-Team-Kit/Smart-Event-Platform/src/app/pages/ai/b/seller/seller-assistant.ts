import { UiPageHeader } from '../../../../shared/ui';
// Brief 9 · AI Seller Assistant (company). Upload a product photo; AI drafts the name, description,
// category, keywords, visible specifications and a starting price from similar products. The company
// reviews every field, then publishes through Saif's ProductsApi (his validation rules apply). Agent B.
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, firstValueFrom, of } from 'rxjs';
import type { Company } from '../../../../models/company';
import type { Category } from '../../../../models/category';
import type { NewProduct } from '../../../../models/product';
import { imageFileToDataUrl } from '../../../../services/ai-api';
import { AiApiB, type SellerDraft } from '../../../../services/ai-api.b';
import { CategoryService } from '../../../../services/categories-api';
import { DeliveryPartners } from '../../../../services/delivery-partners';
import { ProductsApi } from '../../../../services/products-api';
import { AdvancedSession } from '../advanced/advanced-session';
import { isAmount, isWholeQuantity } from '../advanced/advanced-models';
import { ConditionCheck, type ConditionResult } from '../condition/condition-check';

interface ListingForm {
  name: string;
  description: string;
  keywords: string;
  categoryId: string;
  deliveryProviderId: string;
  offerType: 'sale' | 'rent' | 'both';
  condition: 'new' | 'used';
  salePrice: number | null;
  dailyRentalPrice: number | null;
  weeklyRentalPrice: number | null;
  quantity: number | null;
  specifications: string;
  images: string;
  rentalTerms: string;
}

@Component({
  selector: 'app-seller-assistant',
  imports: [FormsModule, RouterLink, ConditionCheck, UiPageHeader],
  templateUrl: './seller-assistant.html',
  styleUrl: '../advanced/advanced.css',
  styles: `.preview { max-inline-size: 280px; border-radius: var(--radius-md); }`,
})
export class SellerAssistantPage {
  private readonly ai = inject(AiApiB);
  private readonly productsApi = inject(ProductsApi);
  private readonly categoriesApi = inject(CategoryService);
  private readonly delivery = inject(DeliveryPartners);
  private readonly session = inject(AdvancedSession);
  private readonly router = inject(Router);

  protected readonly photo = signal('');
  protected readonly draft = signal<SellerDraft | null>(null);
  protected readonly deliveryPartners = signal<Company[] | null>(null);
  protected readonly availablePartnersError = signal(false);
  protected readonly categories = signal<Category[]>([]);
  protected readonly busy = signal('');
  protected readonly error = signal('');
  protected readonly errors = signal<Record<string, string>>({});
  protected notes = '';
  protected form: ListingForm = blank();

  constructor() {
    firstValueFrom(this.categoriesApi.getCategories().pipe(catchError(() => of([] as Category[])))).then((c) => this.categories.set(c));
    void this.loadPartners();
  }

  protected async loadPartners(): Promise<void> {
    this.availablePartnersError.set(false);
    this.deliveryPartners.set(null);
    try {
      const id = await this.session.companyId();
      this.deliveryPartners.set(id ? await this.delivery.approved(id) : []);
    } catch {
      this.availablePartnersError.set(true);
    }
  }

  protected async pick(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.error.set('');
    try {
      this.photo.set(await imageFileToDataUrl(file, 1400));
      this.draft.set(null);
    } catch (e) {
      this.error.set((e as Error).message);
    }
  }

  protected async run(): Promise<void> {
    if (!this.photo()) return void this.error.set('Upload a product photo first.');
    this.busy.set('ai');
    this.error.set('');
    try {
      const d = await firstValueFrom(this.ai.sellerAssistant({ image: this.photo(), notes: this.notes.trim() || undefined }));
      this.draft.set(d);
      this.form = {
        ...this.form,
        name: d.name,
        description: d.description,
        keywords: d.keywords.join(', '),
        categoryId: d.categoryId,
        offerType: d.offerType,
        condition: d.condition,
        salePrice: d.offerType === 'rent' ? 0 : d.pricing.salePrice,
        dailyRentalPrice: d.offerType === 'sale' ? 0 : d.pricing.dailyRentalPrice,
        weeklyRentalPrice: d.offerType === 'sale' ? 0 : d.pricing.weeklyRentalPrice,
        specifications: Object.entries(d.specifications).map(([k, v]) => `${k}: ${v}`).join('\n'),
      };
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.busy.set('');
    }
  }

  protected useCondition(r: ConditionResult): void {
    // Saif's products.condition is only new/used; anything with visible wear counts as used.
    this.form.condition = r.rating === 'new' ? 'new' : 'used';
  }

  private validate(): Record<string, string> {
    const f = this.form;
    const e: Record<string, string> = {};
    if (!f.name.trim()) e['name'] = 'Enter a product name.';
    else if (f.name.length > 80) e['name'] = 'Keep the name under 80 characters.';
    if (!f.description.trim()) e['description'] = 'Enter a description.';
    if (!f.categoryId) e['categoryId'] = 'Choose a category.';
    if (!this.deliveryPartners()?.some(provider => provider.id === f.deliveryProviderId)) {
      e['deliveryProviderId'] = 'Choose one of your approved delivery partners.';
    }
    const sells = f.offerType !== 'rent';
    const rents = f.offerType !== 'sale';
    if (sells && (!isAmount(f.salePrice) || f.salePrice === 0)) e['salePrice'] = 'Enter a sale price above 0 JOD.';
    if (rents && (!isAmount(f.dailyRentalPrice) || f.dailyRentalPrice === 0)) e['dailyRentalPrice'] = 'Enter a daily rental price above 0 JOD.';
    if (rents && (!isAmount(f.weeklyRentalPrice) || f.weeklyRentalPrice === 0)) e['weeklyRentalPrice'] = 'Enter a weekly rental price above 0 JOD.';
    if (!isWholeQuantity(f.quantity)) e['quantity'] = 'Enter the stock as a whole number of at least 1.';
    const urls = lines(f.images);
    if (!urls.length) e['images'] = 'Add at least one image link (https://…).';
    else if (!urls.every((u) => /^https?:\/\/\S+$/i.test(u))) e['images'] = 'Each line must be an image link starting with http:// or https://.';
    return e;
  }

  protected async publish(): Promise<void> {
    const errors = this.validate();
    this.errors.set(errors);
    if (Object.keys(errors).length) return void this.error.set('Fix the highlighted fields before publishing.');
    const companyId = await this.session.companyId();
    if (!companyId) return void this.error.set('No company profile is linked to this account.');
    if (!confirm(`Publish "${this.form.name.trim()}" to the Eventory catalog?`)) return;
    const f = this.form;
    const keywords = f.keywords.split(',').map((k) => k.trim()).filter(Boolean);
    const product: NewProduct = {
      companyId,
      name: f.name.trim(),
      images: lines(f.images),
      categoryId: f.categoryId,
      deliveryProviderId: f.deliveryProviderId,
      description: f.description.trim() + (keywords.length ? `\nTags: ${keywords.join(', ')}` : ''),
      offerType: f.offerType,
      salePrice: f.offerType === 'rent' ? 0 : f.salePrice!,
      dailyRentalPrice: f.offerType === 'sale' ? 0 : f.dailyRentalPrice!,
      weeklyRentalPrice: f.offerType === 'sale' ? 0 : f.weeklyRentalPrice!,
      quantity: f.quantity!,
      specifications: Object.fromEntries(lines(f.specifications).map((l) => {
        const [k, ...v] = l.split(':');
        return [k.trim(), v.join(':').trim()];
      })),
      condition: f.condition,
      rentalTerms: f.rentalTerms.trim(),
      availability: { available: true },
    };
    this.busy.set('publish');
    try {
      const saved = await firstValueFrom(this.productsApi.create(product));
      await this.router.navigate(['/products', saved.id]);
    } catch {
      this.error.set('The product was not published. Try again.');
    } finally {
      this.busy.set('');
    }
  }
}

function lines(text: string): string[] {
  return text.split('\n').map((l) => l.trim()).filter(Boolean);
}

function blank(): ListingForm {
  return {
    name: '', description: '', keywords: '', categoryId: '', deliveryProviderId: '', offerType: 'both', condition: 'new',
    salePrice: null, dailyRentalPrice: null, weeklyRentalPrice: null, quantity: 1,
    specifications: '', images: '', rentalTerms: '',
  };
}
