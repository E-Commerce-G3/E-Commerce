import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager, UiPhoto, UiSkeletonGrid, UiStat } from '../../../shared/ui';
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, combineLatest, distinctUntilChanged, map, type Observable, of, startWith, Subject, switchMap } from 'rxjs';
import { InventoryApi } from '../../../services/inventory-api';
import { type InventoryBalance, type StockStatus } from '../../../services/inventory-stock';
import { AdvancedStore } from '../../ai/b/advanced/advanced-store';
import type { EquipmentUnit } from '../../ai/b/advanced/advanced-models';
import { InventoryUnitsPanel } from './inventory-units-panel';

const stockLabels: Record<StockStatus, string> = {
  available: 'Available',
  low: 'Low stock',
  out: 'Out of stock',
  overallocated: 'Over-allocated',
  unverified: 'Unverified',
};

type InventoryState =
  | { kind: 'ready'; rows: InventoryBalance[]; today: number; omittedProducts: number }
  | { kind: 'no-company' | 'loading' | 'error' };

@Component({
  selector: 'app-company-inventory-management',
  imports: [DatePipe, RouterLink, UiPageHeader, UiIcon, UiStat, UiEmptyState, UiSkeletonGrid, UiPhoto, InventoryUnitsPanel, UiPager],
  templateUrl: './company-inventory-management.html',
  styleUrls: ['../dashboard.css', './company-inventory-management.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompanyInventoryManagement {
  private readonly route = inject(ActivatedRoute);
  private readonly inventory = inject(InventoryApi);
  private readonly reload = new Subject<void>();
  private readonly company = this.route.data.pipe(
    map(data => data['companyId'] as string),
    distinctUntilChanged(),
  );
  protected readonly companyId = toSignal(this.company, { initialValue: '' });
  protected readonly state = toSignal(combineLatest([this.company, this.reload.pipe(startWith(undefined))]).pipe(
    switchMap(([companyId]): Observable<InventoryState> => {
      if (!companyId) return of({ kind: 'no-company' });
      return this.inventory.readCompany(companyId).pipe(
        map(data => ({ ...data, kind: 'ready' as const })),
        catchError(() => of({ kind: 'error' as const })),
        startWith({ kind: 'loading' as const }),
      );
    }),
  ), { initialValue: { kind: 'loading' } as InventoryState });

  /** #23 Equipment tracking: tagged units by product (kept in this browser until the advanced API exists). */
  private readonly advanced = inject(AdvancedStore);
  protected readonly unitsByProduct = toSignal(combineLatest([this.company, this.reload.pipe(startWith(undefined))]).pipe(
    switchMap(([companyId]) => companyId
      ? this.advanced.list<EquipmentUnit>('equipment-units', { companyId }).pipe(catchError(() => of([] as EquipmentUnit[])))
      : of([] as EquipmentUnit[])),
    map(units => units.reduce((all, unit) => all.set(unit.productId, [...(all.get(unit.productId) ?? []), unit]), new Map<string, EquipmentUnit[]>())),
  ), { initialValue: new Map<string, EquipmentUnit[]>() });
  /** Product whose units panel is open (one at a time). */
  protected readonly unitsOpen = signal<string | null>(null);

  protected tagged(productId: string): number {
    return (this.unitsByProduct().get(productId) ?? []).filter(unit => unit.status !== 'retired').length;
  }

  protected needsAttention(productId: string): number {
    return (this.unitsByProduct().get(productId) ?? []).filter(unit => unit.status === 'maintenance' || (unit.status !== 'retired' && unit.condition === 'damaged')).length;
  }

  protected toggleUnits(productId: string): void {
    if (this.unitsOpen() === productId) return this.closeUnits();
    this.unitsOpen.set(productId);
    setTimeout(() => document.getElementById(`units-title-${productId}`)?.focus());
  }

  protected closeUnits(): void {
    const id = this.unitsOpen();
    this.unitsOpen.set(null);
    if (id) setTimeout(() => document.getElementById(`units-btn-${id}`)?.focus());
  }

  protected readonly search = signal('');
  protected readonly offer = signal('all');
  protected readonly status = signal('all');
  protected readonly sort = signal('name');
  protected readonly labels = stockLabels;
  protected readonly statusOptions = Object.entries(stockLabels);
  protected readonly failedImages = signal(new Set<string>());
  protected readonly titleFor = productTitle;
  protected readonly rows = computed(() => {
    const state = this.state();
    return state.kind === 'ready' ? state.rows : [];
  });
  protected readonly metrics = computed(() => {
    const rows = this.rows();
    const sum = (select: (row: InventoryBalance) => number | null) =>
      rows.reduce((total, row) => total + (select(row) ?? 0), 0);
    // Rework 2026-12-09: three tiles; product counts per stock status are in the status tabs.
    return [
      { label: 'Available units', value: sum(row => row.available) },
      { label: 'Committed sales', value: sum(row => row.committed) },
      { label: 'Currently rented', value: sum(row => row.rented) },
    ];
  });
  /** Stock-status tabs with counts; each count uses the same match as `results()`. */
  protected readonly statusTabs = computed(() => {
    const rows = this.rows();
    return [
      { value: 'all', label: 'All', count: rows.length },
      ...this.statusOptions.map(([value, label]) => ({
        value, label,
        count: rows.filter(row => matchesStatus(row, value)).length,
      })),
    ];
  });
  protected readonly results = computed(() => {
    const query = this.search().trim().toLowerCase();
    const offer = this.offer();
    const status = this.status();
    const sort = this.sort();
    return this.rows().filter(row =>
      (offer === 'all' || row.product.offerType === offer)
      && (status === 'all' || matchesStatus(row, status))
      && (!query || productTitle(row).toLowerCase().includes(query) || row.product.id.toLowerCase().includes(query)),
    ).sort((left, right) => {
      if (sort === 'available' && left.available !== right.available) {
        return (left.available ?? Infinity) - (right.available ?? Infinity);
      }
      if (sort === 'stock' && left.baseline !== right.baseline) {
        return (right.baseline ?? -1) - (left.baseline ?? -1);
      }
      return productTitle(left).localeCompare(productTitle(right))
        || left.product.id.localeCompare(right.product.id, undefined, { numeric: true });
    });
  });
  /** Table paging (2026-12-09): shared pager, back to page 1 when the list changes. */
  protected readonly pagedRows = pagedList(this.results, 10);
  protected readonly hasUnverified = computed(() => this.rows().some(row => row.available === null));
  protected readonly overallocatedCount = computed(() => this.rows().filter(row => row.overBy > 0).length);

  protected refresh(): void {
    this.failedImages.set(new Set());
    this.reload.next();
  }

  protected reset(): void {
    this.search.set('');
    this.offer.set('all');
    this.status.set('all');
    this.sort.set('name');
  }

  protected image(row: InventoryBalance): string | undefined {
    return Array.isArray(row.product.images)
      ? row.product.images.find(url => typeof url === 'string' && /^https?:\/\//i.test(url))
      : undefined;
  }

  protected hideImage(url: string): void {
    this.failedImages.update(values => new Set(values).add(url));
  }
}

function matchesStatus(row: InventoryBalance, status: string): boolean {
  return row.status === status || (status === 'overallocated' && row.overBy > 0);
}

function productTitle(row: InventoryBalance): string {
  return typeof row.product.name === 'string' && row.product.name.trim()
    ? row.product.name : 'Unnamed product';
}
