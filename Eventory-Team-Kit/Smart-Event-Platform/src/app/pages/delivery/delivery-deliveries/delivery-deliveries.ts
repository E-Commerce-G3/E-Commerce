import { Component, computed, inject, signal } from '@angular/core';
import { StatusBadge } from '../../../shared/status-badge/status-badge';
import { FulfillmentTimeline } from '../../../shared/fulfillment-timeline/fulfillment-timeline';
import { DeliveryWorkspace, type PartnerWork } from '../delivery-workspace';

type State = 'loading' | 'error' | 'no-provider' | 'ready';
type Stage = 'todo' | 'out' | 'done';

interface DeliveryRow {
  key: string;
  /** The next step the delivery partner can take, if any. */
  action: { label: string; run: () => Promise<{ ok: boolean; message: string }> } | null;
  kind: 'order' | 'rental';
  reference: string;
  company: string;
  items: string;
  when: string;
  address: string;
  status: string;
  stage: Stage;
  dispatchedAt?: string;
  deliveredOn?: string;
  returnedOn?: string;
}

const ORDER_STAGES: Record<string, Stage> = { confirmed: 'todo', shipped: 'out', delivered: 'done' };
const RENTAL_STAGES: Record<string, Stage> = {
  approved: 'todo',
  delivered: 'out',
  returned: 'done',
  returnedEarly: 'done',
};

function rowsOf(work: PartnerWork, workspace: DeliveryWorkspace): DeliveryRow[] {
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
      action: r.status === 'approved'
        ? r.dispatchedAt
          ? { label: 'Mark delivered', run: () => workspace.advanceRental(r, 'deliver') }
          : { label: 'Send out for delivery', run: () => workspace.advanceRental(r, 'dispatch') }
        : null,
      kind: 'rental',
      reference: 'Rental #' + r.id,
      company: work.company.name,
      items: `${work.productNames.get(r.productId) ?? 'Product #' + r.productId} × ${r.quantity}`,
      when: `${r.startDate} → ${r.endDate}`,
      address: r.deliveryAddress ?? '',
      status: r.status,
      stage: r.status === 'approved' && r.dispatchedAt ? 'out' : RENTAL_STAGES[r.status],
      dispatchedAt: r.dispatchedAt,
      deliveredOn: r.deliveryDate,
      returnedOn: r.returnDate,
    }));
  return [...orders, ...rentals];
}

// Delivery provider · Deliveries: partner orders and rentals to prepare, deliver and collect.
// The partner ships and delivers orders and delivers rentals; confirming, cancelling and returns stay
// with the selling company (pages 43 and 48).
// Integration 2026-12-09 (Ahmad, P1).
@Component({
  selector: 'app-delivery-deliveries',
  imports: [StatusBadge, FulfillmentTimeline],
  templateUrl: './delivery-deliveries.html',
  styleUrl: '../delivery.css',
})
export class DeliveryDeliveries {
  private readonly workspace = inject(DeliveryWorkspace);

  protected readonly state = signal<State>('loading');
  protected readonly work = signal<PartnerWork[]>([]);
  protected readonly stage = signal<Stage | ''>('todo');
  protected readonly stages = [
    { value: 'todo', label: 'To deliver' },
    { value: 'out', label: 'Out (shipped or on rent)' },
    { value: 'done', label: 'Done' },
    { value: '', label: 'All' },
  ] as const;

  protected readonly rows = computed(() => {
    const stage = this.stage();
    return this.work()
      .flatMap((w) => rowsOf(w, this.workspace))
      // "To deliver" lists everything still waiting for the partner, including items already sent out.
      .filter((row) => !stage || row.stage === stage || (stage === 'todo' && !!row.action))
      .sort((a, b) => a.when.localeCompare(b.when));
  });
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

  protected setStage(event: Event): void {
    this.stage.set((event.target as HTMLSelectElement).value as Stage | '');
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
