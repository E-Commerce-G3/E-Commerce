import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager, UiSheet, UiSkeletonGrid } from '../../../shared/ui';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Observable, catchError, forkJoin, from, of, switchMap } from 'rxjs';
import { CONDITION_LABELS } from '../../ai/b/advanced/advanced-models';
import { ConditionCheck, type ConditionResult } from '../../ai/b/condition/condition-check';
import { NewRental, Rental, RentalStatus } from '../../../models/rental';
import { RentalsApi } from '../../../services/rentals-api';
import { UsersApi } from '../../../services/users-api';
import {
  availableQuantity,
  earlyReturnTotalPrice,
  parseIsoDate,
  todayIso,
} from '../../../services/rental-rules';
import { StatusBadge } from '../../../shared/status-badge/status-badge';
import { isOverdue, money, shortDateLabel } from '../../rentals/rental-format';
import { RentalProduct, RentalProducts } from '../../rentals/rental-products';
import { RentalCompanies } from '../../rentals/rental-companies';

// Page 43 — Manage Rentals (company). Owner: P2 — Ghaith. Task: GHA-08 in tasks/ghaith.md.
// Brief: view rental requests, accept or reject them, track duration, delivery and return,
// and update equipment status.
//
// Flow: pending → approved | rejected; approved → delivered | cancelled;
//       delivered → returned | returnedEarly (early return re-prices to the days used, GHA-02).
// Only approved and delivered rentals hold stock (BLOCKING_STATUSES), so approving re-checks
// availability with fresh data. Equipment stock itself is Saif's `products` / Ahmad's
// inventory (44): they count rented units with the same rule; this page doesn't edit products.
// The company is the signed-in account's `companies` record (CurrentCompany). Customer names
// come from Abdallah's UsersApi (MockAPI profile by Firebase uid); products from Saif's API.

type LoadState = 'loading' | 'ready' | 'noCompany' | 'error';
type Filter = 'pending' | 'approved' | 'delivered' | 'closed' | 'all';

const FILTERS: { id: Filter; label: string; statuses: readonly RentalStatus[] | null }[] = [
  { id: 'pending', label: 'Requests', statuses: ['pending'] },
  { id: 'approved', label: 'Approved', statuses: ['approved'] },
  { id: 'delivered', label: 'Out on rent', statuses: ['delivered'] },
  {
    id: 'closed',
    label: 'Closed',
    statuses: ['returned', 'returnedEarly', 'rejected', 'cancelled'],
  },
  { id: 'all', label: 'All', statuses: null },
];

@Component({
  selector: 'app-company-manage-rentals',
  imports: [StatusBadge, RouterLink, ConditionCheck, UiPageHeader, UiIcon, UiSheet, UiEmptyState, UiSkeletonGrid, UiPager],
  templateUrl: './company-manage-rentals.html',
  styleUrls: ['../dashboard.css', './company-manage-rentals.css', './condition-panel.css'],
})
export class CompanyManageRentals {
  private readonly rentalsApi = inject(RentalsApi);
  private readonly rentalProducts = inject(RentalProducts);
  private readonly companies = inject(RentalCompanies);
  private readonly usersApi = inject(UsersApi);
  /** Customer name by Firebase uid; missing until loaded or when the profile can't be read. */
  private readonly customerNames = signal<Record<string, string>>({});
  protected readonly today = todayIso();

  protected readonly state = signal<LoadState>('loading');
  private readonly rentals = signal<Rental[]>([]);
  /** Saif's products by id. Empty when the Products API can't be reached. */
  private readonly products = signal<Record<string, RentalProduct>>({});
  protected readonly filter = signal<Filter>('pending');
  protected readonly expandedId = signal<string | null>(null);
  protected readonly busyId = signal<string | null>(null);
  protected readonly rowError = signal<Record<string, string>>({});
  /** Rental whose return date is being entered, and the value typed. */
  protected readonly returningId = signal<string | null>(null);
  protected readonly returnDate = signal('');
  protected readonly notice = signal('');

  // #11 Condition Checker, inline for returned rentals. Results stay on this page for the
  // session only: the rentals API has no condition field, so nothing is written to it.
  private readonly router = inject(Router);
  protected readonly conditionLabels = CONDITION_LABELS;
  /** Rental whose condition panel is open (one at a time). */
  protected readonly conditionId = signal<string | null>(null);
  /** Rentals whose panel already received a photo (hides the empty-state line). */
  protected readonly photoPicked = signal<Record<string, true>>({});
  /** Ratings confirmed with "Use this rating", by rental id. */
  protected readonly conditions = signal<Record<string, ConditionResult>>({});

  /** Redesign v2 (view only): the rentals whose return sheet and condition sheet are open. */
  protected readonly returningRental = computed(() => this.rentals().find((r) => r.id === this.returningId()) ?? null);
  protected readonly conditionRental = computed(() => this.rentals().find((r) => r.id === this.conditionId()) ?? null);

  protected readonly filters = computed(() =>
    FILTERS.map((f) => ({
      ...f,
      count: f.statuses
        ? this.rentals().filter((r) => f.statuses!.includes(r.status)).length
        : this.rentals().length,
    })),
  );

  protected readonly shown = computed(() => {
    const statuses = FILTERS.find((f) => f.id === this.filter())!.statuses;
    return this.rentals()
      .filter((r) => !statuses || statuses.includes(r.status))
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  });
  /** Table paging (2026-12-09): shared pager, back to page 1 when the list changes. */
  protected readonly pagedRentals = pagedList(this.shown, 10);

  protected readonly money = money;
  protected readonly dateLabel = shortDateLabel;

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    // The signed-in company's id (`companies.userId` = Firebase uid, see rental-companies.ts).
    from(this.companies.currentId())
      .pipe(
        switchMap((companyId) =>
          companyId
            ? forkJoin({
                rentals: this.rentalsApi.listByCompany(companyId),
                products: this.rentalProducts.byId().pipe(catchError(() => of({}))),
              })
            : of(null),
        ),
      )
      .subscribe({
        next: (result) => {
          if (!result) {
            this.state.set('noCompany');
            return;
          }
          this.products.set(result.products);
          this.rentals.set(result.rentals);
          this.state.set('ready');
          void this.loadCustomerNames(result.rentals);
        },
        error: () => this.state.set('error'),
      });
  }

  protected productName(r: Rental): string {
    return this.products()[r.productId]?.name ?? 'Product unavailable';
  }

  /** The customer's profile name, or "Customer" while it loads or when it can't be read (no raw ids on screen). */
  protected customerName(r: Rental): string {
    return this.customerNames()[r.customerId] || 'Customer';
  }

  /** One profile lookup per customer (UsersApi.findByFirebaseUid); failures keep the uid. */
  private async loadCustomerNames(rentals: readonly Rental[]): Promise<void> {
    if (!this.usersApi.configured) return;
    const uids = [...new Set(rentals.map((r) => r.customerId))].filter(
      (uid) => uid && !(uid in this.customerNames()),
    );
    const found = await Promise.all(
      uids.map(async (uid) => {
        const profile = await this.usersApi.findByFirebaseUid(uid).catch(() => null);
        return [uid, profile?.name?.trim() ?? ''] as const;
      }),
    );
    this.customerNames.update((names) => ({ ...names, ...Object.fromEntries(found.filter(([, name]) => name)) }));
  }

  protected overdue(r: Rental): boolean {
    return isOverdue(r, this.today);
  }

  /** Opens the condition panel under this rental (closing any other) or closes it. */
  protected toggleCondition(id: string): void {
    if (this.conditionId() === id) return this.closeCondition();
    // A reopened panel starts a fresh checker with no photo, so show the empty-state hint again.
    this.photoPicked.update(({ [id]: _removed, ...rest }) => rest);
    this.conditionId.set(id);
    setTimeout(() => document.getElementById(`condition-title-${id}`)?.focus());
  }

  /** Closes the condition panel and returns focus to its "Check condition" button. */
  protected closeCondition(): void {
    const id = this.conditionId();
    this.conditionId.set(null);
    if (id) setTimeout(() => document.getElementById(`condition-btn-${id}`)?.focus());
  }

  /** The file input inside <app-condition-check> bubbles its change event to the host. */
  protected conditionPhoto(id: string, event: Event): void {
    if ((event.target as HTMLInputElement | null)?.type === 'file') {
      this.photoPicked.update((picked) => ({ ...picked, [id]: true }));
    }
  }

  protected useCondition(id: string, result: ConditionResult): void {
    this.conditions.update((all) => ({ ...all, [id]: result }));
  }

  /** Same hand-off as the standalone checker (condition-page.ts toUnit). */
  protected recordOnUnit(r: Rental, c: ConditionResult): void {
    void this.router.navigate(['/company/equipment'], {
      queryParams: {
        product: r.productId,
        condition: c.rating,
        note: [c.summary, ...c.findings].join('\n').slice(0, 900),
      },
    });
  }

  protected toggle(id: string): void {
    this.expandedId.update((current) => (current === id ? null : id));
  }

  /**
   * Approves only if the request is still pending and the units are free on every day.
   * Stock and rentals are both read fresh, since the company may have changed the quantity.
   */
  protected approve(r: Rental): void {
    this.begin(r.id);
    forkJoin({
      fresh: this.rentalsApi.listByProduct(r.productId),
      product: this.rentalProducts.get(r.productId),
    }).subscribe({
      next: ({ fresh, product }) => {
        if (!product) {
          this.busyId.set(null);
          return this.setError(
            r.id,
            'This product no longer exists, so stock can’t be checked. Reject the request.',
          );
        }
        const current = fresh.find((x) => x.id === r.id);
        if (!current || current.status !== 'pending') {
          this.busyId.set(null);
          if (current) this.replace(current);
          return this.setError(
            r.id,
            `This request changed: it is now ${current?.status ?? 'gone'}.`,
          );
        }
        const free = availableQuantity(product.quantity, fresh, r.startDate, r.endDate, r.id);
        if (free < r.quantity) {
          this.busyId.set(null);
          return this.setError(
            r.id,
            free === 0
              ? 'No units are free for these dates any more. Reject it or ask the customer for other dates.'
              : `Only ${free} of ${r.quantity} units are free for these dates. Reject it or ask the customer for fewer.`,
          );
        }
        this.save(r, { status: 'approved' }, `Rental #${r.id} approved.`);
      },
      error: () => this.fail(r.id),
    });
  }

  protected reject(r: Rental): void {
    this.begin(r.id);
    this.save(r, { status: 'rejected' }, `Rental #${r.id} rejected.`);
  }

  /** The customer cancelled an approved rental before delivery. */
  protected cancel(r: Rental): void {
    this.begin(r.id);
    this.save(r, { status: 'cancelled' }, `Rental #${r.id} cancelled.`);
  }

  protected markDelivered(r: Rental): void {
    this.begin(r.id);
    this.save(
      r,
      { status: 'delivered', deliveryDate: this.today },
      `Rental #${r.id} marked as delivered.`,
    );
  }

  protected startReturn(r: Rental): void {
    this.returningId.set(r.id);
    this.returnDate.set(this.today < r.endDate ? this.today : r.endDate);
    this.clearError(r.id);
  }

  protected cancelReturn(): void {
    this.returningId.set(null);
  }

  /** Before the end date → returnedEarly, re-priced to the days used; otherwise returned. */
  protected confirmReturn(r: Rental): void {
    const date = this.returnDate();
    if (!parseIsoDate(date)) return this.setError(r.id, 'Choose the return date.');
    if (date < r.startDate)
      return this.setError(r.id, 'The return date can’t be before the start date.');
    if (date > this.today) return this.setError(r.id, 'The return date can’t be in the future.');

    const changes: Partial<NewRental> = { returnDate: date, status: 'returned' };
    if (date < r.endDate) {
      const product = this.products()[r.productId];
      if (!product)
        return this.setError(
          r.id,
          'The product couldn’t be loaded, so the early-return price can’t be worked out. Reload and try again.',
        );
      changes.status = 'returnedEarly';
      changes.totalPrice = earlyReturnTotalPrice(product, r, date);
    }
    this.begin(r.id);
    this.save(
      r,
      changes,
      `Rental #${r.id} returned${changes.status === 'returnedEarly' ? ' early' : ''}.`,
    );
  }

  private save(r: Rental, changes: Partial<NewRental>, message: string): void {
    this.run(this.rentalsApi.update(r.id, changes), r.id, (updated) => {
      this.replace(updated);
      this.returningId.set(null);
      this.notice.set(message);
    });
  }

  private run(request: Observable<Rental>, id: string, done: (rental: Rental) => void): void {
    request.subscribe({
      next: (rental) => {
        this.busyId.set(null);
        done(rental);
      },
      error: () => this.fail(id),
    });
  }

  private begin(id: string): void {
    this.busyId.set(id);
    this.notice.set('');
    this.clearError(id);
  }

  private replace(updated: Rental): void {
    this.rentals.update((list) => list.map((r) => (r.id === updated.id ? updated : r)));
  }

  private fail(id: string): void {
    this.busyId.set(null);
    this.setError(id, 'The change wasn’t saved. Check your connection and try again.');
  }

  private setError(id: string, message: string): void {
    this.rowError.update((errors) => ({ ...errors, [id]: message }));
  }

  private clearError(id: string): void {
    this.rowError.update(({ [id]: _removed, ...rest }) => rest);
  }
}
