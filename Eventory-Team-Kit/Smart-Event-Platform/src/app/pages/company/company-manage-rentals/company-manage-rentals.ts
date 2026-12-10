import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager, UiSheet, UiSkeletonGrid } from '../../../shared/ui';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Observable, catchError, firstValueFrom, forkJoin, from, of, switchMap } from 'rxjs';
import { CONDITION_LABELS } from '../../ai/b/advanced/advanced-models';
import { ConditionCheck, type ConditionResult } from '../../ai/b/condition/condition-check';
import type { Order } from '../../../models/order';
import { DeliveryPartners } from '../../../services/delivery-partners';
import { DeliveryTracking } from '../../../shared/delivery-tracking';
import { withCustomerPrices, DELIVERY_PRICING_SINCE } from '../../../services/delivery-pricing';
import { NewRental, Rental, RentalStatus } from '../../../models/rental';
import { RentalsApi } from '../../../services/rentals-api';
import { InventoryApi } from '../../../services/inventory-api';
import { rentalAvailability, type InventoryBalance } from '../../../services/inventory-stock';
import { UsersApi } from '../../../services/users-api';
import {
  earlyReturnTotalPrice,
  parseIsoDate,
  todayIso,
} from '../../../services/rental-rules';
import { StatusBadge } from '../../../shared/status-badge/status-badge';
import { FulfillmentTimeline } from '../../../shared/fulfillment-timeline/fulfillment-timeline';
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
  imports: [StatusBadge, RouterLink, ConditionCheck, FulfillmentTimeline, DeliveryTracking, UiPageHeader, UiIcon, UiSheet, UiEmptyState, UiSkeletonGrid, UiPager],
  templateUrl: './company-manage-rentals.html',
  styleUrls: ['../dashboard.css', './company-manage-rentals.css', './condition-panel.css'],
})
export class CompanyManageRentals {
  private readonly partners = inject(DeliveryPartners);
  private readonly rentalsApi = inject(RentalsApi);
  private readonly inventory = inject(InventoryApi);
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
  /** Stock balances by product id, for the free-units line on pending requests (2026-12-10). */
  private readonly balances = signal<Map<string, InventoryBalance>>(new Map());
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

  /**
   * Units free for a pending request's dates, with approved and delivered rentals and committed
   * sales counted (the same rule Approve checks). Null while loading or when stock can't be read.
   */
  protected freeFor(r: Rental): { free: number; enough: boolean } | null {
    if (r.status !== 'pending') return null;
    const balance = this.balances().get(r.productId);
    const free = balance ? rentalAvailability(balance, { startDate: r.startDate, endDate: r.endDate }) : null;
    return free === null ? null : { free, enough: free >= r.quantity };
  }

  private loadBalances(products: RentalProduct[]): void {
    if (!products.length) return;
    this.inventory.readForProducts(products).subscribe({
      next: (balances) => this.balances.set(balances),
      error: () => this.balances.set(new Map()),
    });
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
          this.loadBalances(Object.values(result.products));
        },
        error: () => this.state.set('error'),
      });
  }

  protected productName(r: Rental): string {
    return r.productName || this.products()[r.productId]?.name || 'Product unavailable';
  }

  /** The customer's profile name, or "Customer" while it loads or when it can't be read (no raw ids on screen). */
  protected customerName(r: Rental): string {
    return r.delivery?.contact?.fullName || this.customerNames()[r.customerId] || 'Customer';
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
  protected async approve(r: Rental): Promise<void> {
    if (this.busyId()) return;
    this.begin(r.id);
    try {
      const seller = await this.partners.seller();
      const current = await firstValueFrom(this.rentalsApi.getById(r.id));
      if (current?.status !== 'pending' || current.companyId !== seller.id) {
        throw new Error('This request changed. Refresh before approving.');
      }
      const availability = await this.inventory.validateRental({ ...current, rentalId: current.id });
      if (!availability.approved) throw new Error(availability.issues.join(' '));
      this.save(current, { status: 'approved' }, `Rental #${r.id} approved.`);
    } catch (error) {
      this.busyId.set(null);
      this.setError(r.id, error instanceof Error ? error.message : 'Rental availability could not be checked.');
    }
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

  /** Reject or cancel, asked in a sheet first (the integrate branch used a browser confirm). */
  protected readonly confirming = signal<{ rental: Rental; action: 'reject' | 'cancel' } | null>(null);

  protected confirmAction(): void {
    const pending = this.confirming();
    if (!pending) return;
    this.confirming.set(null);
    if (pending.action === 'reject') this.reject(pending.rental);
    else this.cancel(pending.rental);
  }

  protected dispatch(r: Rental): void {
    this.begin(r.id);
    this.save(r, { dispatchedAt: new Date().toISOString() }, `Rental #${r.id} is out for delivery.`);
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
      const product = r.rentalRates ?? this.products()[r.productId];
      if (!product)
        return this.setError(
          r.id,
          'The product couldn’t be loaded, so the early-return price can’t be worked out. Reload and try again.',
        );
      changes.status = 'returnedEarly';
      const rates = !r.delivery && r.startDate >= DELIVERY_PRICING_SINCE ? withCustomerPrices(product) : product;
      changes.totalPrice = earlyReturnTotalPrice(rates, r, date);
    }
    this.begin(r.id);
    this.save(
      r,
      changes,
      `Rental #${r.id} returned${changes.status === 'returnedEarly' ? ' early' : ''}.`,
    );
  }

  private save(r: Rental, changes: Partial<NewRental>, message: string): void {
    const request = from(this.partners.seller()).pipe(switchMap(seller =>
      this.rentalsApi.update(r.id, changes, r.status, seller.id),
    ));
    this.run(request, r.id, (updated) => {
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

  protected deliverySaved(record: Rental | Order): void {
    if (!('items' in record)) this.replace(record);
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
