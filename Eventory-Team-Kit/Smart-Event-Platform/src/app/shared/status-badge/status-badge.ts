import { deliveryStatuses, type DeliveryStatus } from '../../models/delivery';
import { Component, computed, input } from '@angular/core';

/**
 * Shared status badge for orders, rentals and bookings (owner: Ghaith, P2).
 * Maps only the status values in docs/shared-contracts.md › Status values.
 * Unknown values show as a muted badge with the raw value, never a guess.
 *
 *   <app-status-badge status="pending" />
 *   <app-status-badge [status]="rental.status" kind="rental" />
 */
export type StatusKind = 'order' | 'rental' | 'booking' | 'delivery';
type Tone = 'success' | 'warn' | 'danger' | 'info' | 'muted';

const STATUSES: Record<string, { label: string; tone: Tone }> = {
  pending: { label: 'Pending', tone: 'warn' },
  active: { label: 'Active', tone: 'success' },
  suspended: { label: 'Suspended', tone: 'danger' },
  approved: { label: 'Approved', tone: 'info' },
  confirmed: { label: 'Confirmed', tone: 'info' },
  shipped: { label: 'Shipped', tone: 'info' },
  delivered: { label: 'Delivered', tone: 'success' },
  returned: { label: 'Returned', tone: 'success' },
  returnedEarly: { label: 'Returned early', tone: 'success' },
  completed: { label: 'Completed', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  cancelled: { label: 'Cancelled', tone: 'muted' },
};

@Component({
  selector: 'app-status-badge',
  template: `<span class="badge" [class]="'badge-' + view().tone"><span class="badge-dot" aria-hidden="true"></span>{{ view().label }}</span>`,
})
export class StatusBadge {
  readonly status = input.required<string>();
  readonly kind = input<StatusKind>();

  protected readonly view = computed(() => {
    const status = this.status();
    if (this.kind() === 'delivery' && Object.hasOwn(deliveryStatuses, status)) {
      const tone: Tone = status === 'reassignmentRequired' ? 'warn'
        : status === 'received' || status === 'delivered' ? 'success' : STATUSES[status]?.tone ?? 'info';
      return { label: deliveryStatuses[status as DeliveryStatus], tone };
    }
    const known = STATUSES[status];
    if (!known) return { label: status, tone: 'muted' as Tone };
    // A delivered rental is still out with the customer, so it is in progress, not finished.
    if (status === 'delivered' && this.kind() === 'rental') return { label: 'Out on rent', tone: 'info' as Tone };
    return known;
  });
}
