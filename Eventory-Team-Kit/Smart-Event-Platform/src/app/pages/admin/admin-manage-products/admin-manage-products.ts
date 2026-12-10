import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, signal } from '@angular/core';
import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager, UiSheet, UiSkeletonGrid } from '../../../shared/ui';
import { firstValueFrom } from 'rxjs';
import type { Category } from '../../../models/category';
import type { Company } from '../../../models/company';
import type { Product } from '../../../models/product';
import { CategoryService } from '../../../services/categories-api';
import { CompaniesApi } from '../../../services/companies-api';
import { offerLabel } from '../../company/company-manage-products/product-options';
import { OrdersApi } from '../../../services/orders-api';
import { ProductsApi } from '../../../services/products-api';
import { RentalsApi } from '../../../services/rentals-api';

type ProductDraft = {
  name: string;
  description: string;
  salePrice: string;
  dailyRentalPrice: string;
  weeklyRentalPrice: string;
  quantity: string;
};

@Component({
  selector: 'app-admin-manage-products',
  imports: [UiPageHeader, UiIcon, UiSheet, UiEmptyState, UiSkeletonGrid, UiPager],
  templateUrl: './admin-manage-products.html',
  styleUrls: ['../../company/dashboard.css', '../admin-page.css', '../admin-dialog.css', './admin-manage-products.css'],
})
export class AdminManageProducts {
  // Records whose company/provider/category no longer exists share one "Unknown" filter option.
  private companyKey(id: string): string { return this.companies().some((c) => c.id === id) ? id : 'unknown'; }
  private categoryKey(id: string): string { return this.categories().some((c) => c.id === id) ? id : 'unknown'; }
  protected readonly products = signal<Product[]>([]);
  protected readonly companies = signal<Company[]>([]);
  protected readonly categories = signal<Category[]>([]);
  protected readonly offerLabel = offerLabel;
  protected readonly isLoading = signal(true);
  protected readonly loadError = signal('');
  protected readonly companyLoadError = signal('');
  protected readonly actionMessage = signal('');
  protected readonly actionError = signal('');
  protected readonly search = signal('');
  protected readonly companyFilter = signal('');
  protected readonly categoryFilter = signal('');
  protected readonly offerFilter = signal('');
  protected readonly details = signal<Product | null>(null);
  protected readonly editingProduct = signal<Product | null>(null);
  protected readonly editDraft = signal<ProductDraft | null>(null);
  protected readonly editError = signal('');
  protected readonly savingProductId = signal('');
  protected readonly deleteCandidate = signal<Product | null>(null);
  protected readonly deleteError = signal('');
  protected readonly deleteState = signal<'idle' | 'checking' | 'deleting' | 'blocked'>('idle');
  protected readonly deleteBusy = computed(() => {
    const state = this.deleteState();
    return state === 'checking' || state === 'deleting';
  });

  protected readonly companyIds = computed(() => [...new Set(this.products().map(({ companyId }) => this.companyKey(companyId)))].sort());
  protected readonly categoryIds = computed(() => [...new Set(this.products().map(({ categoryId }) => this.categoryKey(categoryId)))].sort());
  protected readonly offerTypes = computed(() => [...new Set(this.products().map(({ offerType }) => offerType))].sort());
  protected readonly filteredProducts = computed(() => {
    const query = this.search().trim().toLocaleLowerCase();
    return this.products().filter((product) => {
      const searchable = [product.name, product.description, product.companyId, product.categoryId]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase();
      return (
        (!query || searchable.includes(query)) &&
        (!this.companyFilter() || this.companyKey(product.companyId) === this.companyFilter()) &&
        (!this.categoryFilter() || this.categoryKey(product.categoryId) === this.categoryFilter()) &&
        (!this.offerFilter() || product.offerType === this.offerFilter())
      );
    });
  });
  /** Table paging (2026-12-09): shared pager, back to page 1 when the list changes. */
  protected readonly pagedProducts = pagedList(this.filteredProducts, 10);

  constructor(
    private readonly productsApi: ProductsApi,
    private readonly companiesApi: CompaniesApi,
    private readonly categoryService: CategoryService,
    private readonly ordersApi: OrdersApi,
    private readonly rentalsApi: RentalsApi,
  ) {
    this.loadProducts();
    this.loadCompanies();
  }

  protected loadProducts(): void {
    this.isLoading.set(true);
    this.loadError.set('');
    this.productsApi.list().subscribe({
      next: (products) => {
        this.products.set(products);
        this.isLoading.set(false);
      },
      error: () => {
        this.loadError.set('Products couldn’t be loaded. Try again.');
        this.isLoading.set(false);
      },
    });
  }

  protected resetFilters(): void {
    this.search.set('');
    this.companyFilter.set('');
    this.categoryFilter.set('');
    this.offerFilter.set('');
  }

  protected setSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected setCompanyFilter(event: Event): void {
    this.companyFilter.set((event.target as HTMLSelectElement).value);
  }

  protected setCategoryFilter(event: Event): void {
    this.categoryFilter.set((event.target as HTMLSelectElement).value);
  }

  protected setOfferFilter(event: Event): void {
    this.offerFilter.set((event.target as HTMLSelectElement).value);
  }

  protected categoryLabel(categoryId: string): string {
    return this.categories().find((category) => category.id === categoryId)?.name || 'Uncategorised';
  }

  protected companyLabel(companyId: string): string {
    return this.companies().find((company) => company.id === companyId)?.name || 'Unknown company';
  }

  protected priceSummary(product: Product): string {
    if (product.offerType === 'sale') return `${this.money(product.salePrice)} sale`;
    if (product.offerType === 'rent') {
      return `${this.money(product.dailyRentalPrice)} / day · ${this.money(product.weeklyRentalPrice)} / week`;
    }
    if (product.offerType === 'both') {
      return `${this.money(product.salePrice)} sale · ${this.money(product.dailyRentalPrice)} / day`;
    }
    return `Sale ${this.money(product.salePrice)} · day ${this.money(product.dailyRentalPrice)} · week ${this.money(product.weeklyRentalPrice)}`;
  }

  protected showDetails(product: Product): void {
    this.actionMessage.set('');
    this.actionError.set('');
    this.details.set(product);
  }

  protected closeDetails(): void {
    this.details.set(null);
  }

  protected startEdit(product: Product): void {
    this.details.set(null);
    this.editError.set('');
    this.editingProduct.set(product);
    this.editDraft.set({
      name: product.name,
      description: product.description,
      salePrice: String(product.salePrice),
      dailyRentalPrice: String(product.dailyRentalPrice),
      weeklyRentalPrice: String(product.weeklyRentalPrice),
      quantity: String(product.quantity),
    });
  }

  protected updateDraft(field: keyof ProductDraft, event: Event): void {
    const value = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
    this.editDraft.update((draft) => (draft ? { ...draft, [field]: value } : draft));
  }

  protected cancelEdit(): void {
    this.editingProduct.set(null);
    this.editDraft.set(null);
    this.editError.set('');
  }

  protected async saveEdit(): Promise<void> {
    const product = this.editingProduct();
    const draft = this.editDraft();
    if (!product || !draft) return;

    const offerType = product.offerType;
    if (!['sale', 'rent', 'both'].includes(offerType)) {
      this.editError.set('This offer type has no approved editing rule yet. Ask the product owner to confirm it.');
      return;
    }

    const quantity = Number(draft.quantity);
    const salePrice = this.optionalPrice(draft.salePrice);
    const dailyRentalPrice = this.optionalPrice(draft.dailyRentalPrice);
    const weeklyRentalPrice = this.optionalPrice(draft.weeklyRentalPrice);
    if (!draft.name.trim()) {
      this.editError.set('Product name is required.');
      return;
    }
    if (draft.quantity.trim() === '' || !Number.isSafeInteger(quantity) || quantity < 0) {
      this.editError.set('Quantity must be a whole number of zero or more.');
      return;
    }
    if (
      [draft.salePrice, draft.dailyRentalPrice, draft.weeklyRentalPrice].some(
        (value) => value.trim() !== '' && this.optionalPrice(value) === null,
      )
    ) {
      this.editError.set('Prices must be zero or more.');
      return;
    }
    if (
      (offerType !== 'rent' && salePrice === null) ||
      (offerType !== 'sale' && (dailyRentalPrice === null || weeklyRentalPrice === null))
    ) {
      this.editError.set('Enter non-negative prices required by this product’s recorded offer type.');
      return;
    }

    const changes = {
      name: draft.name.trim(),
      description: draft.description.trim(),
      quantity,
      salePrice: salePrice ?? product.salePrice,
      dailyRentalPrice: dailyRentalPrice ?? product.dailyRentalPrice,
      weeklyRentalPrice: weeklyRentalPrice ?? product.weeklyRentalPrice,
    };
    this.savingProductId.set(product.id);
    this.editError.set('');
    this.actionError.set('');
    try {
      const updated = await firstValueFrom(this.productsApi.updateAsAdmin(product.id, changes));
      this.products.update((products) => products.map((item) => (item.id === updated.id ? updated : item)));
      this.editingProduct.set(null);
      this.editDraft.set(null);
      this.actionMessage.set(`Saved changes to ${updated.name}.`);
    } catch {
      this.editError.set('The product wasn’t updated. Try again.');
    } finally {
      this.savingProductId.set('');
    }
  }

  protected requestDelete(product: Product): void {
    this.actionError.set('');
    this.actionMessage.set('');
    this.deleteError.set('');
    this.deleteState.set('idle');
    this.deleteCandidate.set(product);
  }

  protected cancelDelete(): void {
    if (this.deleteBusy()) return;
    this.closeDeleteDialog();
  }

  protected async confirmDelete(): Promise<void> {
    const product = this.deleteCandidate();
    if (!product || this.deleteState() !== 'idle') return;
    this.deleteState.set('checking');
    this.deleteError.set('');
    try {
      const [orders, rentals] = await Promise.all([
        firstValueFrom(this.ordersApi.list()),
        firstValueFrom(this.rentalsApi.listByProduct(product.id)),
      ]);
      const hasOpenOrder = orders.some(
        (order) =>
          order.status !== 'delivered' &&
          order.status !== 'cancelled' &&
          order.items.some((item) => item?.productId === product.id),
      );
      // Rental history still looks up the product by ID.
      if (hasOpenOrder || rentals.length) {
        const references = [hasOpenOrder ? 'an open order' : '', rentals.length ? 'a rental record' : '']
          .filter(Boolean)
          .join(' and ');
        this.deleteError.set(`This product cannot be deleted because it is linked to ${references}.`);
        this.deleteState.set('blocked');
        return;
      }
    } catch {
      this.deleteError.set('Orders and rentals could not be checked. Try again.');
      this.deleteState.set('idle');
      return;
    }

    this.deleteState.set('deleting');
    let message = `${product.name} was deleted.`;
    try {
      await firstValueFrom(this.productsApi.delete(product.id));
    } catch (error) {
      if (!(error instanceof HttpErrorResponse) || error.status !== 404) {
        this.deleteError.set('Deletion could not be confirmed. Try again.');
        this.deleteState.set('idle');
        return;
      }
      message = `${product.name} has already been deleted.`;
    }
    this.products.update((products) => products.filter((item) => item.id !== product.id));
    this.closeDeleteDialog();
    this.actionMessage.set(message);
  }

  private closeDeleteDialog(): void {
    this.deleteCandidate.set(null);
    this.deleteError.set('');
    this.deleteState.set('idle');
  }

  private loadCompanies(): void {
    this.companiesApi.getCompanies().subscribe({
      next: (companies) => this.companies.set(companies),
      error: () => this.companyLoadError.set('Company names couldn’t be loaded.'),
    });
    // Category names for the table and filter (shared, cached catalog data).
    this.categoryService.getCategories().subscribe({ next: (list) => this.categories.set(list), error: () => undefined });
  }

  private optionalPrice(value: string): number | null {
    if (value.trim() === '') return null;
    const price = Number(value);
    return Number.isFinite(price) && price >= 0 ? price : null;
  }

  private money(amount: number): string {
    return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(amount)} JOD`;
  }
}
