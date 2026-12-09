import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager, UiPhoto, UiSheet, UiSkeletonGrid } from '../../../shared/ui';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, from, of, switchMap } from 'rxjs';
import { NewProduct, Product } from '../../../models/product';
import type { Company } from '../../../models/company';
import { DeliveryPartners } from '../../../services/delivery-partners';
import { OrdersApi } from '../../../services/orders-api';
import { ProductsApi } from '../../../services/products-api';
import { RentalsApi } from '../../../services/rentals-api';
import { ProductForm } from './product-form/product-form';
import { CurrentCompany } from '../../../shared/current-company';
import { offerLabel } from './product-options';

// Page 42 — Manage Products. Owner: P4 — Saif. Task: SAI-02 in tasks/saif.md.
@Component({
  selector: 'app-company-manage-products',
  imports: [RouterLink, ProductForm, UiPageHeader, UiIcon, UiSheet, UiEmptyState, UiSkeletonGrid, UiPhoto, UiPager],
  templateUrl: './company-manage-products.html',
  styleUrls: ['../dashboard.css', './company-manage-products.css'],
})
export class CompanyManageProducts {
  private readonly partners = inject(DeliveryPartners);
  protected readonly approvedPartners = signal<Company[]>([]);
  private readonly api = inject(ProductsApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly currentCompany = inject(CurrentCompany);
  private readonly ordersApi = inject(OrdersApi);
  private readonly rentalsApi = inject(RentalsApi);
  /** The signed-in company's id (Amani's `companies` record with userId = Firebase uid). */
  protected readonly companyId = signal<string | null>(null);

  protected readonly offerLabel = offerLabel;
  protected readonly products = signal<Product[]>([]);
  /** The catalog in name order (rework 2026-12-09). */
  protected readonly sorted = computed(() => [...this.products()].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '')));
  /** Table paging (2026-12-09): shared pager, back to page 1 when the list changes. */
  protected readonly pagedProducts = pagedList(this.sorted, 10);
  /** Product waiting for the delete confirmation sheet. */
  protected readonly pendingDelete = signal<Product | null>(null);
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
          return companyId ? forkJoin([this.api.list({ companyId }), from(this.partners.approved(companyId))]) : of(null);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (products) => {
          if (products === null) {
            this.state.set('no-company');
            return;
          }
          this.products.set(products[0]);
          this.approvedPartners.set(products[1]);
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  protected deliveryProviderName(id: string | undefined): string {
    return this.approvedPartners().find(partner => partner.id === id)?.name
      ?? (id ? 'No longer a partner' : 'Not assigned');
  }

  protected open(target: Product | 'new', event: Event): void {
    if (target === 'new' && !this.approvedPartners().length) return;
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
            ? [product, ...list]
            : list.map((p) => (p.id === product.id ? product : p)),
        );
        this.saving.set(false);
        this.message.set(`${product.name} was saved.`);
        this.close();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.actionError.set(error instanceof Error ? error.message : 'The product was not saved. Try again.');
      },
    });
  }

  protected remove(product: Product): void {
    // Integration 2026-12-09: open orders and every rental read the product by id, so a referenced
    // product is not deleted. Delivered and cancelled orders keep their own name and price.
    this.pendingDelete.set(null);
    this.deletingId.set(product.id);
    this.message.set('');
    this.actionError.set('');
    forkJoin({ orders: this.ordersApi.list(), rentals: this.rentalsApi.listByProduct(product.id) })
      .pipe(
        switchMap(({ orders, rentals }) => {
          const openOrders = orders.filter(
            (order) =>
              ['pending', 'confirmed', 'shipped'].includes(order.status) &&
              order.items.some((item) => item.productId === product.id),
          ).length;
          const linkedRentals = rentals.filter((rental) => rental.productId === product.id).length;
          if (openOrders || linkedRentals) {
            throw new ProductInUseError(
              `${product.name} has ${openOrders} open order(s) and ${linkedRentals} rental(s), so it was not deleted. Edit it and clear "Available" to stop new sales and rentals.`,
            );
          }
          return this.api.delete(product.id);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.products.update((list) => list.filter((p) => p.id !== product.id));
          const open = this.editing();
          if (open !== 'new' && open?.id === product.id) this.editing.set(null);
          this.deletingId.set(null);
          this.message.set(`${product.name} was deleted.`);
        },
        error: (error: unknown) => {
          this.deletingId.set(null);
          this.actionError.set(
            error instanceof ProductInUseError
              ? error.message
              : `${product.name} was not deleted. Orders and rentals could not be checked, or the request failed. Try again.`,
          );
        },
      });
  }
}

class ProductInUseError extends Error {}
