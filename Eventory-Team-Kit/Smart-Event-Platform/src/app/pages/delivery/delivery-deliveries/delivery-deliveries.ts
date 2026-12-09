import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { deliveryAddressLine, type Delivery, type ProviderDeliveryAction } from '../../../models/delivery';
import { DeliveryWorkflow, type DeliveryKind } from '../../../services/delivery-workflow';
import { StatusBadge } from '../../../shared/status-badge/status-badge';
import { FulfillmentTimeline } from '../../../shared/fulfillment-timeline/fulfillment-timeline';
import { delivered, DeliveryWorkspace, type PartnerWork } from '../delivery-workspace';

interface DeliveryRow {
  id: string;
  kind: DeliveryKind;
  company: string;
  items: string;
  date: string;
  delivery: Delivery;
}

@Component({
  selector: 'app-delivery-deliveries',
  imports: [DecimalPipe, StatusBadge, FulfillmentTimeline],
  templateUrl: './delivery-deliveries.html',
  styleUrl: '../delivery.css',
})
export class DeliveryDeliveries {
  private readonly workspace = inject(DeliveryWorkspace);
  private readonly workflow = inject(DeliveryWorkflow);

  protected readonly state = signal<'loading' | 'error' | 'no-provider' | 'ready'>('loading');
  private readonly work = signal<PartnerWork[]>([]);
  protected readonly stage = signal('active');
  protected readonly busy = signal(false);
  protected readonly notice = signal<{ ok: boolean; message: string } | null>(null);
  protected readonly addressLine = deliveryAddressLine;

  protected readonly rows = computed(() => this.work().flatMap(work => [
    ...work.orders.map((order): DeliveryRow => ({
      id: order.id, kind: 'order', company: work.company.name, delivery: order.delivery,
      items: order.items.map(item => `${item.productName} × ${item.quantity}`).join(', '), date: order.createdAt.slice(0, 10),
    })),
    ...work.rentals.map((rental): DeliveryRow => ({
      id: rental.id, kind: 'rental', company: work.company.name, delivery: rental.delivery,
      items: `${rental.productName || 'Product #' + rental.productId} × ${rental.quantity}`,
      date: rental.deliveryDate || rental.startDate,
    })),
  ]).filter(row => this.stage() === 'all' || delivered(row.delivery) === (this.stage() === 'completed'))
    .sort((a, b) => a.date.localeCompare(b.date)));

  constructor() {
    void this.load();
  }

  protected async run(row: DeliveryRow, action: ProviderDeliveryAction): Promise<void> {
    if (this.busy()) return;
    if (action === 'reject' && !confirm('Reject this delivery request? The company can assign another provider.')) return;
    this.busy.set(true);
    this.notice.set(null);
    try {
      await this.workflow.handle(row.kind, row.id, action);
      this.notice.set({ ok: true, message: 'Delivery updated.' });
    } catch (error) {
      this.notice.set({ ok: false, message: error instanceof Error ? error.message : 'Check the saved delivery and try again.' });
    } finally {
      await this.load();
      this.busy.set(false);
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
