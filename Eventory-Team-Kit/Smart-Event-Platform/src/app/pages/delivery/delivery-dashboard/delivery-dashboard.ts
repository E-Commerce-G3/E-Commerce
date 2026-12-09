import { UiEmptyState, UiIcon, UiPageHeader, UiStat } from '../../../shared/ui';
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { type DeliveryData, DeliveryWorkspace, type PartnerWork, partnerEarnings } from '../delivery-workspace';

type State = 'loading' | 'error' | 'no-provider' | 'ready';

// Delivery provider · Dashboard. Integration 2026-12-09 (Ahmad, P1).
@Component({
  selector: 'app-delivery-dashboard',
  imports: [DecimalPipe, RouterLink, UiPageHeader, UiIcon, UiStat, UiEmptyState],
  templateUrl: './delivery-dashboard.html',
  styleUrls: ['../../company/dashboard.css', '../delivery.css', './delivery-dashboard.css'],
})
export class DeliveryDashboard {
  private readonly workspace = inject(DeliveryWorkspace);

  protected readonly state = signal<State>('loading');
  protected readonly data = signal<DeliveryData | null>(null);
  protected readonly work = signal<PartnerWork[]>([]);

  protected readonly openDeliveries = computed(() =>
    this.work().reduce(
      (sum, w) =>
        sum +
        w.orders.filter((o) => o.status === 'confirmed' || o.status === 'shipped').length +
        w.rentals.filter((r) => r.status === 'approved').length,
      0,
    ),
  );
  protected readonly earnings = computed(() =>
    this.work().reduce((sum, w) => sum + Math.round(partnerEarnings(w).share * 1000), 0) / 1000,
  );
  protected readonly incomplete = computed(() => this.work().some((w) => !w.ok));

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
