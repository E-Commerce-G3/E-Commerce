import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { from, of, switchMap } from 'rxjs';
import { NewProduct, Product } from '../../../models/product';
import { ProductsApi } from '../../../services/products-api';
import { ProductForm } from './product-form/product-form';
import { CurrentCompany } from '../../../shared/current-company';
import { offerLabel } from './product-options';

// Page 42 — Manage Products. Owner: P4 — Saif. Task: SAI-02 in tasks/saif.md.
@Component({
  selector: 'app-company-manage-products',
  imports: [ProductForm],
  templateUrl: './company-manage-products.html',
  styleUrls: ['../../saif-ui.css', '../../saif-motion.css', './company-manage-products.css'],
})
export class CompanyManageProducts {
  private readonly api = inject(ProductsApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly currentCompany = inject(CurrentCompany);
  /** The signed-in company's id (Amani's `companies` record with userId = Firebase uid). */
  protected readonly companyId = signal<string | null>(null);

  protected readonly offerLabel = offerLabel;
  protected readonly products = signal<Product[]>([]);
  protected readonly state = signal<'loading' | 'error' | 'no-company' | 'ready'>('loading');
  /** 'new' while creating, the product while editing, null when the form is closed. */
  protected readonly editing = signal<Product | 'new' | null>(null);
  protected readonly saving = signal(false);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly message = signal('');
  protected readonly actionError = signal('');
  private opener: HTMLElement | null = null;

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    from(this.currentCompany.id())
      .pipe(
        switchMap((companyId) => {
          this.companyId.set(companyId);
          return companyId ? this.api.list({ companyId }) : of(null);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (products) => {
          if (products === null) {
            this.state.set('no-company');
            return;
          }
          this.products.set(products);
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  protected open(target: Product | 'new', event: Event): void {
    this.opener = event.currentTarget as HTMLElement;
    this.message.set('');
    this.actionError.set('');
    this.editing.set(target);
  }

  protected close(): void {
    this.editing.set(null);
    const opener = this.opener;
    setTimeout(() => opener?.focus());
  }

  protected save(data: NewProduct): void {
    const target = this.editing();
    if (!target || this.saving()) return;
    this.saving.set(true);
    this.actionError.set('');
    const request = target === 'new' ? this.api.create(data) : this.api.update(target.id, data);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (product) => {
        this.products.update((list) =>
          target === 'new'
            ? [...list, product]
            : list.map((p) => (p.id === product.id ? product : p)),
        );
        this.saving.set(false);
        this.message.set(`${product.name} was saved.`);
        this.close();
      },
      error: () => {
        this.saving.set(false);
        this.actionError.set('The product was not saved. Check your connection and try again.');
      },
    });
  }

  protected remove(product: Product): void {
    // TBD (team decision): rule for products that have open orders or rentals.
    const question = `Delete "${product.name}"? Open orders or rentals may still point to it. This cannot be undone.`;
    if (!confirm(question)) return;
    this.deletingId.set(product.id);
    this.message.set('');
    this.actionError.set('');
    this.api
      .delete(product.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.products.update((list) => list.filter((p) => p.id !== product.id));
          const open = this.editing();
          if (open !== 'new' && open?.id === product.id) this.editing.set(null);
          this.deletingId.set(null);
          this.message.set(`${product.name} was deleted.`);
        },
        error: () => {
          this.deletingId.set(null);
          this.actionError.set(`${product.name} was not deleted. Try again.`);
        },
      });
  }
}
