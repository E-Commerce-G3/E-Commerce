import { Component, computed, inject, signal } from '@angular/core';
import { StatusBadge, type StatusKind } from '../../../shared/status-badge/status-badge';
import { DeliveryWorkspace, type PartnerWork } from '../delivery-workspace';

type State = 'loading' | 'error' | 'no-provider' | 'ready';
type Stage = 'todo' | 'out' | 'done';

interface DeliveryRow {
  key: string;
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

function rowsOf(work: PartnerWork): DeliveryRow[] {
  const orders = work.orders
    .filter((o) => ORDER_STAGES[o.status])
    .map((o): DeliveryRow => ({
      key: 'order-' + o.id,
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
      kind: 'rental',
      reference: 'Rental #' + r.id,
      company: work.company.name,
      items: `${work.productNames.get(r.productId) ?? 'Product #' + r.productId} × ${r.quantity}`,
      when: `${r.startDate} → ${r.endDate}`,
      address: '',
      status: r.status,
      stage: RENTAL_STAGES[r.status],
    }));
  return [...orders, ...rentals];
}

// Delivery provider · Deliveries: partner orders and rentals to prepare, deliver and collect.
// Read-only: the selling company changes order and rental statuses (pages 43 and 48).
// Integration 2026-12-09 (Ahmad, P1).
@Component({
  selector: 'app-delivery-deliveries',
  imports: [StatusBadge],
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
      .flatMap(rowsOf)
      .filter((row) => !stage || row.stage === stage)
      .sort((a, b) => a.when.localeCompare(b.when));
  });
  protected readonly incomplete = computed(() => this.work().some((w) => !w.ok));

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
