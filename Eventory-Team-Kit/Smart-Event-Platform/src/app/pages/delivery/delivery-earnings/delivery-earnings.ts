import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager, UiStat } from '../../../shared/ui';
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { DELIVERY_SHARE_RATE } from '../../../services/delivery-pricing';
import {
  DeliveryWorkspace,
  earningOrders,
  earningRentals,
  type PartnerWork,
  partnerEarnings,
} from '../delivery-workspace';

type State = 'loading' | 'error' | 'no-provider' | 'ready';

// Delivery provider · Earnings: 15% of each partner's committed orders and earning rentals since
// the partnership was accepted. Integration 2026-12-09 (Ahmad, P1).
@Component({
  selector: 'app-delivery-earnings',
  imports: [DecimalPipe, UiPageHeader, UiIcon, UiStat, UiEmptyState, UiPager],
  templateUrl: './delivery-earnings.html',
  styleUrls: ['../../company/dashboard.css', '../delivery.css', './delivery-earnings.css'],
})
export class DeliveryEarnings {
  private readonly workspace = inject(DeliveryWorkspace);

  protected readonly percent = Math.round(DELIVERY_SHARE_RATE * 100);
  protected readonly state = signal<State>('loading');
  protected readonly work = signal<PartnerWork[]>([]);

  protected readonly rows = computed(() =>
    this.work().map((w) => ({
      work: w,
      orders: earningOrders(w).length,
      rentals: earningRentals(w).length,
      ...partnerEarnings(w),
    })).filter(row => row.orders || row.rentals),
  );
  /** Table paging (2026-12-09): shared pager, back to page 1 when the list changes. */
  protected readonly pagedRows = pagedList(this.rows, 10);
  protected readonly total = computed(() =>
    this.rows().reduce((sum, row) => sum + Math.round(row.share * 1000), 0) / 1000,
  );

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
      this.work.set(await this.workspace.work(data));
      this.state.set('ready');
    } catch {
      this.state.set('error');
    }
  }
}
