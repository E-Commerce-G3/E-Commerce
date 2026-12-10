import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager, UiSheet, UiSkeletonGrid } from '../../../shared/ui';
import { Component, HostListener, computed, signal } from '@angular/core';
import { FormsModule, type NgForm } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { CategoryService } from '../../../services/categories-api';
import { CompaniesApi } from '../../../services/companies-api';
import { isDeliveryCategory } from '../../../services/delivery-partners';
import { MarketplaceDirectory } from '../../marketplace/marketplace-directory';
import { ProductsApi } from '../../../services/products-api';
import { ServicesApi } from '../../../services/services-api';
import type { Category } from '../../../models/category';

type CategoryDraft = Omit<Category, 'id'>;
type Notice = { kind: 'success' | 'error' | 'info'; message: string };
/** Products, services and (since 2026-12-09) service providers whose `companies.categoryId` is the category. */
type CategoryUsage = { products: string[]; services: string[]; providers: string[] };
const inUse = (usage: CategoryUsage) => usage.products.length + usage.services.length + usage.providers.length > 0;

@Component({
  selector: 'app-admin-manage-categories',
  imports: [FormsModule, UiPageHeader, UiIcon, UiSheet, UiEmptyState, UiSkeletonGrid, UiPager],
  templateUrl: './admin-manage-categories.html',
  styleUrls: ['../../company/dashboard.css', '../admin-page.css', '../admin-dialog.css', './admin-manage-categories.css'],
})
export class AdminManageCategories {
  // P7's category seed uses the product/service values requested for the real catalog.
  protected readonly approvedCategoryTypes: readonly string[] = ['product', 'service'];

  protected readonly canCheckCategoryUsage = true;
  protected readonly deleteBlockedReason =
    'Product and service references will be checked before deletion. Categories in use cannot be deleted.';

  protected readonly categories = signal<Category[]>([]);
  protected readonly isLoading = signal(false);
  protected readonly loadError = signal('');
  protected readonly searchTerm = signal('');
  protected readonly typeFilter = signal('');
  protected readonly notice = signal<Notice | null>(null);
  protected readonly isSubmitting = signal(false);
  protected readonly isDeleting = signal(false);
  protected readonly imageFallbackIds = signal<ReadonlySet<string>>(new Set());
  protected readonly hiddenUnverifiedCount = signal(0);
  protected readonly filteredCategories = computed(() => {
    const query = this.searchTerm().trim().toLocaleLowerCase();
    const selectedType = this.typeFilter();

    return this.categories().filter((category) => {
      const matchesName = !query || category.name?.toLocaleLowerCase().includes(query);
      const matchesType = !selectedType || category.type === selectedType;
      return matchesName && matchesType;
    });
  });
  /** Table paging (2026-12-09): shared pager, back to page 1 when the list changes. */
  protected readonly pagedCategories = pagedList(this.filteredCategories, 10);

  protected modalMode: 'create' | 'edit' | null = null;
  protected deleteTarget: Category | null = null;
  protected draft: CategoryDraft = this.emptyDraft();
  protected formError = '';

  constructor(
    private readonly categoryService: CategoryService,
    private readonly productsApi: ProductsApi,
    private readonly servicesApi: ServicesApi,
    private readonly directory: MarketplaceDirectory,
    private readonly companiesApi: CompaniesApi,
  ) {
    this.loadCategories();
  }

  protected get hasApprovedTypes(): boolean {
    return this.approvedCategoryTypes.length > 0;
  }

  protected get hasActiveFilters(): boolean {
    return Boolean(this.searchTerm().trim() || this.typeFilter());
  }

  protected get duplicateName(): boolean {
    const name = this.draft.name.trim().toLocaleLowerCase();
    const type = this.draft.type;
    if (!name || !type) return false;

    return this.categories().some(
      (category) =>
        category.id !== this.editingCategoryId &&
        category.type === type &&
        category.name.trim().toLocaleLowerCase() === name,
    );
  }

  private editingCategoryId: string | null = null;

  protected loadCategories(): void {
    this.isLoading.set(true);
    this.loadError.set('');

    this.categoryService.getCategories().subscribe({
      next: (categories) => {
        const records = Array.isArray(categories) ? categories : [];
        const approved = records.filter((category) => this.approvedCategoryTypes.includes(category.type));
        this.categories.set(approved);
        this.hiddenUnverifiedCount.set(records.length - approved.length);
        this.imageFallbackIds.set(new Set());
        this.isLoading.set(false);
      },
      error: () => {
        this.loadError.set('We could not load categories. Check your connection and try again.');
        this.isLoading.set(false);
      },
    });
  }

  protected resetFilters(): void {
    this.searchTerm.set('');
    this.typeFilter.set('');
  }

  protected openCreateModal(): void {
    this.modalMode = 'create';
    this.editingCategoryId = null;
    this.draft = this.emptyDraft();
    this.formError = '';
  }

  protected openEditModal(category: Category): void {
    this.modalMode = 'edit';
    this.editingCategoryId = category.id;
    this.draft = {
      name: category.name ?? '',
      type: category.type ?? '',
      image: category.image ?? '',
      description: category.description ?? '',
    };
    this.formError = '';
  }

  protected closeFormModal(): void {
    if (this.isSubmitting()) return;
    this.modalMode = null;
    this.editingCategoryId = null;
    this.formError = '';
  }

  protected saveCategory(form: NgForm): void {
    this.notice.set(null);
    this.formError = '';

    if (!this.hasApprovedTypes) {
      this.formError = 'Saving is paused until the team approves the category types.';
      return;
    }

    if (form.invalid || !this.isDraftValid()) {
      form.control.markAllAsTouched();
      this.formError = 'Complete all required fields with valid values before saving.';
      return;
    }

    if (this.duplicateName) {
      this.formError = 'A category with this name already exists for the selected type.';
      return;
    }

    const payload: CategoryDraft = {
      name: this.draft.name.trim(),
      type: this.draft.type,
      image: this.draft.image.trim(),
      description: this.draft.description.trim(),
    };

    this.isSubmitting.set(true);
    void this.submitCategory(payload);
  }

  private async submitCategory(payload: CategoryDraft): Promise<void> {
    const editingId = this.modalMode === 'edit' ? this.editingCategoryId : null;
    const original = editingId ? this.categories().find((category) => category.id === editingId) : undefined;
    // Delivery providers are recognised by the "Delivery" service category (delivery-partners.ts).
    if (original && isDeliveryCategory(original) && !isDeliveryCategory(payload)) {
      this.isSubmitting.set(false);
      this.formError = 'The Delivery category marks delivery providers. Keep its name and the service type.';
      return;
    }
    // Changing the type would move every product or service that uses it to the wrong taxonomy.
    if (editingId && original && original.type !== payload.type) {
      try {
        const usage = await this.findUsage(editingId);
        if (inUse(usage)) {
          this.isSubmitting.set(false);
          this.formError = `The type cannot change while ${this.describeUsage(usage)} use this category.`;
          return;
        }
      } catch {
        this.isSubmitting.set(false);
        this.formError = 'Could not verify category usage, so the type was not changed.';
        return;
      }
    }

    const request = editingId
      ? this.categoryService.updateCategory(editingId, payload)
      : this.categoryService.addCategory(payload);

    request.subscribe({
      next: () => {
        const wasEditing = this.modalMode === 'edit';
        this.isSubmitting.set(false);
        this.closeAfterSave();
        this.notice.set({
          kind: 'success',
          message: wasEditing ? 'Category updated successfully.' : 'Category added successfully.',
        });
        this.loadCategories();
        this.directory.refresh();
      },
      error: () => {
        this.isSubmitting.set(false);
        this.formError = 'The category could not be saved. Please try again.';
      },
    });
  }

  protected openDeleteModal(category: Category): void {
    this.deleteTarget = category;
  }

  protected closeDeleteModal(): void {
    if (this.isDeleting()) return;
    this.deleteTarget = null;
  }

  protected async confirmDelete(): Promise<void> {
    const target = this.deleteTarget;
    if (!this.canCheckCategoryUsage || !target) return;
    this.isDeleting.set(true);
    try {
      const usage = await this.findUsage(target.id);
      if (inUse(usage)) {
        this.notice.set({
          kind: 'info',
          message: `"${target.name}" cannot be deleted. It is used by ${this.describeUsage(usage)}. Move those listings to another category first.`,
        });
        this.deleteTarget = null;
        return;
      }
      await firstValueFrom(this.categoryService.deleteCategory(target.id));
      this.deleteTarget = null;
      this.notice.set({ kind: 'success', message: 'Category deleted successfully.' });
      this.loadCategories();
      this.directory.refresh();
    } catch {
      this.notice.set({ kind: 'error', message: 'Could not verify category usage or delete it. No category was removed.' });
    } finally {
      this.isDeleting.set(false);
    }
  }

  /** Reads fresh products, services and provider listings; a failed read throws so nothing is deleted. */
  private async findUsage(categoryId: string): Promise<CategoryUsage> {
    const [products, services, companies] = await Promise.all([
      firstValueFrom(this.productsApi.list()),
      firstValueFrom(this.servicesApi.list()),
      firstValueFrom(this.companiesApi.getCompanies()),
    ]);
    return {
      products: products.filter((product) => product.categoryId === categoryId).map((product) => product.name),
      services: services.filter((service) => service.categoryId === categoryId).map((service) => service.name),
      providers: companies.filter((company) => company.categoryId === categoryId).map((company) => company.name),
    };
  }

  private describeUsage(usage: CategoryUsage): string {
    const part = (names: string[], noun: string) => {
      if (!names.length) return '';
      const shown = names.slice(0, 3).join(', ') + (names.length > 3 ? `, +${names.length - 3} more` : '');
      return `${names.length} ${noun}${names.length === 1 ? '' : 's'} (${shown})`;
    };
    return [part(usage.products, 'product'), part(usage.services, 'service'), part(usage.providers, 'service provider')]
      .filter(Boolean)
      .join(' and ');
  }

  protected isImageUsable(category: Category): boolean {
    return this.isHttpUrl(category.image) && !this.imageFallbackIds().has(category.id);
  }

  protected onImageError(categoryId: string): void {
    const updated = new Set(this.imageFallbackIds());
    updated.add(categoryId);
    this.imageFallbackIds.set(updated);
  }

  @HostListener('document:keydown.escape')
  protected closeOpenDialog(): void {
    if (this.modalMode) this.closeFormModal();
    if (this.deleteTarget) this.closeDeleteModal();
  }

  private emptyDraft(): CategoryDraft {
    return { name: '', type: '', image: '', description: '' };
  }

  private isDraftValid(): boolean {
    return Boolean(
      this.draft.name.trim() &&
      this.draft.type &&
      this.approvedCategoryTypes.includes(this.draft.type) &&
      (!this.draft.image.trim() || this.isHttpUrl(this.draft.image)) &&
      (!this.draft.description || this.draft.description.trim()),
    );
  }

  private isHttpUrl(value: string): boolean {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' || url.protocol === 'http:';
    } catch {
      return false;
    }
  }

  private closeAfterSave(): void {
    this.modalMode = null;
    this.editingCategoryId = null;
    this.formError = '';
  }
}
