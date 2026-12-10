import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { deliveryAddressLine, type Delivery, type DeliveryStatus, type ProviderDeliveryAction } from '../../../models/delivery';
import { DeliveryWorkflow, type DeliveryKind } from '../../../services/delivery-workflow';
import { FulfillmentTimeline } from '../../../shared/fulfillment-timeline/fulfillment-timeline';
import { StatusBadge } from '../../../shared/status-badge/status-badge';
import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager, UiSheet, UiSkeletonGrid } from '../../../shared/ui';
import { DeliveryWorkspace, type PartnerWork } from '../delivery-workspace';

type State = 'loading' | 'error' | 'no-provider' | 'ready';
type Stage = 'todo' | 'out' | 'done';

export interface DeliveryRow {
  key: string;
  id: string;
  kind: DeliveryKind;
  reference: string;
  company: string;
  items: string;
  when: string;
  delivery: Delivery;
  stage: Stage;
  /** The steps the delivery provider can take now (DeliveryWorkflow actions). */
  actions: { action: ProviderDeliveryAction; label: string }[];
}

/** Delivery status → stage tab. Only statuses the workspace assigns to a provider appear. */
const STAGES: Partial<Record<DeliveryStatus, Stage>> = {
  requested: 'todo',
  accepted: 'todo',
  shipped: 'out',
  delivered: 'done',
  received: 'done',
};
const ACTIONS: Partial<Record<DeliveryStatus, DeliveryRow['actions']>> = {
  requested: [{ action: 'accept', label: 'Accept delivery' }, { action: 'reject', label: 'Reject' }],
  accepted: [{ action: 'ship', label: 'Mark shipped' }],
  shipped: [{ action: 'deliver', label: 'Mark delivered' }],
};

/** One row per assigned order or rental delivery (also used by the delivery dashboard). */
export function rowsOf(work: PartnerWork): DeliveryRow[] {
  const row = (kind: DeliveryKind, id: string, items: string, when: string, delivery: Delivery): DeliveryRow => ({
    key: `${kind}-${id}`,
    id,
    kind,
    reference: `${kind === 'order' ? 'Order' : 'Rental'} #${id}`,
    company: work.company.name,
    items,
    when,
    delivery,
    stage: STAGES[delivery.status] ?? 'todo',
    actions: ACTIONS[delivery.status] ?? [],
  });
  return [
    ...work.orders.map((o) =>
      row('order', o.id, o.items.map((i) => `${i.productName} × ${i.quantity}`).join(', '), o.createdAt ?? '', o.delivery),
    ),
    ...work.rentals.map((r) =>
      row('rental', r.id, `${r.productName || 'Product unavailable'} × ${r.quantity}`, r.deliveryDate || r.startDate, r.delivery),
    ),
  ];
}

// Delivery provider · Deliveries: orders and rentals assigned to this provider. The provider accepts or
// rejects each delivery, then marks it shipped and delivered (DeliveryWorkflow, integrate branch).
// Stage tabs with counts and the shared pager: Eventory theme rework.
@Component({
  selector: 'app-delivery-deliveries',
  imports: [DatePipe, DecimalPipe, StatusBadge, FulfillmentTimeline, UiPageHeader, UiIcon, UiEmptyState, UiSkeletonGrid, UiPager, UiSheet],
  templateUrl: './delivery-deliveries.html',
  styleUrls: ['../../company/dashboard.css', '../delivery.css'],
})
export class DeliveryDeliveries {
  private readonly workspace = inject(DeliveryWorkspace);
  private readonly workflow = inject(DeliveryWorkflow);

  protected readonly state = signal<State>('loading');
  protected readonly work = signal<PartnerWork[]>([]);
  protected readonly addressLine = deliveryAddressLine;
  protected readonly stage = signal<Stage | ''>('todo');
  protected readonly stages = [
    { value: 'todo', label: 'To deliver' },
    { value: 'out', label: 'Shipped' },
    { value: 'done', label: 'Done' },
    { value: '', label: 'All' },
  ] as const;

  private readonly allRows = computed(() =>
    this.work()
      .flatMap((w) => rowsOf(w))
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
  protected readonly busyKey = signal('');
  protected readonly notice = signal<{ ok: boolean; message: string } | null>(null);
  /** Delivery waiting for the reject confirmation sheet. */
  protected readonly rejecting = signal<DeliveryRow | null>(null);

  constructor() {
    void this.load();
  }

  protected run(row: DeliveryRow, action: ProviderDeliveryAction): void {
    if (action === 'reject') {
      this.rejecting.set(row);
      return;
    }
    void this.handle(row, action);
  }

  protected confirmReject(): void {
    const row = this.rejecting();
    this.rejecting.set(null);
    if (row) void this.handle(row, 'reject');
  }

  private async handle(row: DeliveryRow, action: ProviderDeliveryAction): Promise<void> {
    if (this.busyKey()) return;
    this.busyKey.set(row.key);
    this.notice.set(null);
    try {
      await this.workflow.handle(row.kind, row.id, action);
      this.notice.set({ ok: true, message: `${row.reference} updated.` });
    } catch (error) {
      this.notice.set({ ok: false, message: error instanceof Error ? error.message : 'Check the saved delivery and try again.' });
    } finally {
      await this.load();
      this.busyKey.set('');
    }
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    try {
      const data = await this.workspace.load();
      if (!data) {
        this.state.set('no-provider');
        return;
      }
      this.work.set(await this.workspace.work(data));
      this.state.set('ready');
    } catch {
      this.state.set('error');
    }
  }
}
