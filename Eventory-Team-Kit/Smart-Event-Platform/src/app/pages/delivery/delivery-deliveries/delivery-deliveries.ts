import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager, UiSkeletonGrid } from '../../../shared/ui';
import { Component, computed, inject, signal } from '@angular/core';
import { StatusBadge, type StatusKind } from '../../../shared/status-badge/status-badge';
import { DeliveryWorkspace, type PartnerWork } from '../delivery-workspace';

type State = 'loading' | 'error' | 'no-provider' | 'ready';
type Stage = 'todo' | 'out' | 'done';

export interface DeliveryRow {
  key: string;
  /** The next step the delivery partner can take, if any. */
  action: { label: string; run: () => Promise<{ ok: boolean; message: string }> } | null;
  kind: StatusKind;
  reference: string;
  company: string;
  items: string;
  when: string;
  address: string;
  status: string;
  stage: Stage;
}

const ORDER_STAGES: Record<string, Stage> = { confirmed: 'todo', shipped: 'out', delivered: 'done' };
const RENTAL_STAGES: Record<string, Stage> = {
  approved: 'todo',
  delivered: 'out',
  returned: 'done',
  returnedEarly: 'done',
};

export function rowsOf(work: PartnerWork, workspace: DeliveryWorkspace): DeliveryRow[] {
  const orders = work.orders
    .filter((o) => ORDER_STAGES[o.status])
    .map((o): DeliveryRow => ({
      key: 'order-' + o.id,
      action:
        o.status === 'confirmed'
          ? { label: 'Mark shipped', run: () => workspace.advanceOrder(o, 'shipped') }
          : o.status === 'shipped'
            ? { label: 'Mark delivered', run: () => workspace.advanceOrder(o, 'delivered') }
            : null,
      kind: 'order',
      reference: 'Order #' + o.id,
      company: work.company.name,
      items: o.items.map((i) => `${i.productName} × ${i.quantity}`).join(', '),
      when: (o.createdAt ?? '').slice(0, 10),
      address: [o.address?.line1, o.address?.line2, o.address?.city].filter(Boolean).join(', '),
      status: o.status,
      stage: ORDER_STAGES[o.status],
    }));
  const rentals = work.rentals
    .filter((r) => RENTAL_STAGES[r.status])
    .map((r): DeliveryRow => ({
      key: 'rental-' + r.id,
      action: r.status === 'approved' ? { label: 'Mark delivered', run: () => workspace.deliverRental(r) } : null,
      kind: 'rental',
      reference: 'Rental #' + r.id,
      company: work.company.name,
      items: `${work.productNames.get(r.productId) ?? 'Product unavailable'} × ${r.quantity}`,
      when: `${r.startDate} → ${r.endDate}`,
      address: '',
      status: r.status,
      stage: RENTAL_STAGES[r.status],
    }));
  return [...orders, ...rentals];
}

// Delivery provider · Deliveries: partner orders and rentals to prepare, deliver and collect.
// The partner ships and delivers orders and delivers rentals; confirming, cancelling and returns stay
// with the selling company (pages 43 and 48).
// Integration 2026-12-09 (Ahmad, P1).
@Component({
  selector: 'app-delivery-deliveries',
  imports: [StatusBadge, UiPageHeader, UiIcon, UiEmptyState, UiSkeletonGrid, UiPager],
  templateUrl: './delivery-deliveries.html',
  styleUrls: ['../../company/dashboard.css', '../delivery.css'],
})
export class DeliveryDeliveries {
  private readonly workspace = inject(DeliveryWorkspace);

  protected readonly state = signal<State>('loading');
  protected readonly work = signal<PartnerWork[]>([]);
  protected readonly stage = signal<Stage | ''>('todo');
  protected readonly stages = [
    { value: 'todo', label: 'To deliver' },
    { value: 'out', label: 'Shipped or on rent' },
    { value: 'done', label: 'Done' },
    { value: '', label: 'All' },
  ] as const;

  private readonly allRows = computed(() =>
    this.work()
      .flatMap((w) => rowsOf(w, this.workspace))
      .sort((a, b) => a.when.localeCompare(b.when)),
  );
  /** Rows per stage tab; '' counts every row. */
  protected readonly counts = computed(() => {
    const counts: Record<string, number> = { '': this.allRows().length, todo: 0, out: 0, done: 0 };
    for (const row of this.allRows()) counts[row.stage]++;
    return counts;
  });
  protected readonly rows = computed(() => {
    const stage = this.stage();
    return this.allRows().filter((row) => !stage || row.stage === stage);
  });
  /** Table paging (2026-12-09): shared pager, back to page 1 when the list changes. */
  protected readonly pagedRows = pagedList(this.rows, 10);
  protected readonly incomplete = computed(() => this.work().some((w) => !w.ok));
  protected readonly busyKey = signal('');
  protected readonly notice = signal<{ ok: boolean; message: string } | null>(null);

  protected async run(row: DeliveryRow): Promise<void> {
    if (!row.action || this.busyKey()) return;
    this.busyKey.set(row.key);
    this.notice.set(null);
    try {
      this.notice.set(await row.action.run());
    } catch {
      this.notice.set({ ok: false, message: 'The status was not changed. Check the connection and try again.' });
    } finally {
      this.busyKey.set('');
      await this.load();
    }
  }

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    try {
      const data = await this.workspace.load();
      if (!data) {
        this.state.set('no-provider');
        return;
      }
      this.work.set(await this.workspace.work(data.partners));
      this.state.set('ready');
    } catch {
      this.state.set('error');
    }
  }
}
