import { UiEmptyState, UiIcon, UiPageHeader, UiStat } from '../../../shared/ui';
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DELIVERY_SHARE_RATE } from '../../../services/delivery-pricing';
import { StatusBadge } from '../../../shared/status-badge/status-badge';
import { rowsOf } from '../delivery-deliveries/delivery-deliveries';
import { type DeliveryData, DeliveryWorkspace, type PartnerWork, partnerEarnings } from '../delivery-workspace';

type State = 'loading' | 'error' | 'no-provider' | 'ready';

// Delivery provider · Dashboard. Integration 2026-12-09 (Ahmad, P1).
// Rework 2026-12-09: what needs action first, then key figures, then the next deliveries.
@Component({
  selector: 'app-delivery-dashboard',
  imports: [DecimalPipe, RouterLink, StatusBadge, UiPageHeader, UiIcon, UiStat, UiEmptyState],
  templateUrl: './delivery-dashboard.html',
  styleUrls: ['../../company/dashboard.css', '../delivery.css'],
})
export class DeliveryDashboard {
  private readonly workspace = inject(DeliveryWorkspace);

  protected readonly percent = Math.round(DELIVERY_SHARE_RATE * 100);
  protected readonly state = signal<State>('loading');
  protected readonly data = signal<DeliveryData | null>(null);
  protected readonly work = signal<PartnerWork[]>([]);

  /** Partner orders and rentals with a next step for the delivery provider, oldest first. */
  private readonly openRows = computed(() =>
    this.work()
      .flatMap((w) => rowsOf(w, this.workspace))
      .filter((row) => row.action)
      .sort((a, b) => a.when.localeCompare(b.when)),
  );
  protected readonly nextDeliveries = computed(() => this.openRows().slice(0, 5));
  protected readonly earnings = computed(() =>
    this.work().reduce((sum, w) => sum + Math.round(partnerEarnings(w).share * 1000), 0) / 1000,
  );
  protected readonly incomplete = computed(() => this.work().some((w) => !w.ok));
  protected readonly actions = computed(() => [
    { label: 'Partner requests waiting for your answer', value: this.data()?.requests.length ?? 0, route: '/delivery/requests' },
    { label: 'Orders and rentals to ship or deliver', value: this.openRows().length, route: '/delivery/deliveries' },
  ]);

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
      this.data.set(data);
      this.work.set(await this.workspace.work(data.partners));
      this.state.set('ready');
    } catch {
      this.state.set('error');
    }
  }
}
