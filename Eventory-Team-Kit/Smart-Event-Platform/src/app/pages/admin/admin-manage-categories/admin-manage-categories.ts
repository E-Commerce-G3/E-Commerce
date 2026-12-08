import { Component, HostListener, computed, signal } from '@angular/core';
import { FormsModule, type NgForm } from '@angular/forms';
import { CategoryService } from '../../../services/categories-api';
import type { Category } from '../../../models/category';

type CategoryDraft = Omit<Category, 'id'>;
type Notice = { kind: 'success' | 'error' | 'info'; message: string };

@Component({
  selector: 'app-admin-manage-categories',
  imports: [FormsModule],
  templateUrl: './admin-manage-categories.html',
  styleUrls: ['./admin-manage-categories.css', './admin-manage-categories-dialog.css'],
})
export class AdminManageCategories {
  // Keep this list empty until the team agrees on the categories.type contract.
  // Add approved values here once the decision is recorded in AGENTS.md.
  protected readonly approvedCategoryTypes: readonly string[] = [];

  // Deletion remains unavailable until product and service reference checks exist.
  protected readonly canCheckCategoryUsage = false;
  protected readonly deleteBlockedReason =
    'Deletion is paused until the owner data services are integrated and confirm no products or services reference this category.';

  protected readonly categories = signal<Category[]>([]);
  protected readonly isLoading = signal(false);
  protected readonly loadError = signal('');
  protected readonly searchTerm = signal('');
  protected readonly typeFilter = signal('');
  protected readonly notice = signal<Notice | null>(null);
  protected readonly isSubmitting = signal(false);
  protected readonly isDeleting = signal(false);
  protected readonly imageFallbackIds = signal<ReadonlySet<string>>(new Set());
  protected readonly filteredCategories = computed(() => {
    const query = this.searchTerm().trim().toLocaleLowerCase();
    const selectedType = this.typeFilter();

    return this.categories().filter((category) => {
      const matchesName = !query || category.name?.toLocaleLowerCase().includes(query);
      const matchesType = !selectedType || category.type === selectedType;
      return matchesName && matchesType;
    });
  });

  protected modalMode: 'create' | 'edit' | null = null;
  protected deleteTarget: Category | null = null;
  protected draft: CategoryDraft = this.emptyDraft();
  protected formError = '';

  constructor(private readonly categoryService: CategoryService) {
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
        this.categories.set(Array.isArray(categories) ? categories : []);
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
    const request =
      this.modalMode === 'edit' && this.editingCategoryId
        ? this.categoryService.updateCategory(this.editingCategoryId, payload)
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

  protected confirmDelete(): void {
    // Keep this guard in place until the page can verify that no products or
    // services reference the category. No DELETE request is sent meanwhile.
    if (!this.canCheckCategoryUsage || !this.deleteTarget) {
      this.notice.set({ kind: 'info', message: this.deleteBlockedReason });
      return;
    }

    this.isDeleting.set(true);
    this.categoryService.deleteCategory(this.deleteTarget.id).subscribe({
      next: () => {
        this.isDeleting.set(false);
        this.deleteTarget = null;
        this.notice.set({ kind: 'success', message: 'Category deleted successfully.' });
        this.loadCategories();
      },
      error: () => {
        this.isDeleting.set(false);
        this.notice.set({
          kind: 'error',
          message: 'The category could not be deleted. Please try again.',
        });
      },
    });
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
      this.isHttpUrl(this.draft.image) &&
      this.draft.description.trim(),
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
