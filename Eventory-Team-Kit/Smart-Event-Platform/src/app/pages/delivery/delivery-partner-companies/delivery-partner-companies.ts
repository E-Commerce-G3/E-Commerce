import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager, UiSkeletonGrid } from '../../../shared/ui';
import { DatePipe } from '@angular/common';
import { Component, inject, signal, computed } from '@angular/core';
import { type DeliveryData, DeliveryWorkspace, partnerSince } from '../delivery-workspace';

type State = 'loading' | 'error' | 'no-provider' | 'ready';

// Delivery provider · Partner companies: the companies whose orders and rentals you deliver.
// Integration 2026-12-09 (Ahmad, P1).
@Component({
  selector: 'app-delivery-partner-companies',
  imports: [DatePipe, UiPageHeader, UiIcon, UiEmptyState, UiSkeletonGrid, UiPager],
  templateUrl: './delivery-partner-companies.html',
  styleUrls: ['../../company/dashboard.css', '../delivery.css'],
})
export class DeliveryPartnerCompanies {
  private readonly workspace = inject(DeliveryWorkspace);

  protected readonly state = signal<State>('loading');
  protected readonly data = signal<DeliveryData | null>(null);
  protected readonly since = partnerSince;
  protected readonly partners = computed(() => this.data()?.partners ?? []);
  /** Table paging (2026-12-09): shared pager, back to page 1 when the list changes. */
  protected readonly pagedPartners = pagedList(this.partners, 10);

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    try {
      const data = await this.workspace.load();
      this.data.set(data);
      this.state.set(data ? 'ready' : 'no-provider');
    } catch {
      this.state.set('error');
    }
  }
}
