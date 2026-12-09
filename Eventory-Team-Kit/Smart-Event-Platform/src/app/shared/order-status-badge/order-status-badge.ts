import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { orderStatuses, type OrderStatus } from '../../models/order';

@Component({
  selector: 'app-order-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="badge"
      [class.badge-active]="status() === 'confirmed' || status() === 'delivered'"
      [class.badge-cancelled]="status() === 'cancelled'"
    >{{ label() }}</span>
  `,
  styles: `
    .badge {
      display: inline-block;
      padding: var(--space-1) var(--space-3);
      border-radius: var(--radius-pill);
      background: var(--surface);
      color: var(--fg-2);
      font-size: var(--text-xs);
      font-weight: 700;
    }

    .badge-active {
      background: color-mix(in oklab, var(--success), var(--bg) 87%);
      color: color-mix(in oklab, var(--success), var(--fg) 60%);
    }

    .badge-cancelled {
      background: color-mix(in oklab, var(--danger), var(--bg) 88%);
      color: color-mix(in oklab, var(--danger), var(--fg) 38%);
    }
  `,
})
export class OrderStatusBadge {
  readonly status = input.required<OrderStatus>();
  protected readonly label = computed(() => orderStatuses[this.status()]);
}
