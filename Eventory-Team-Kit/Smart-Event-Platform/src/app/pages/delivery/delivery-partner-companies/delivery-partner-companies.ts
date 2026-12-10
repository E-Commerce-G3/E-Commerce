import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager } from '../../../shared/ui';
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Company } from '../../../models/company';
import { partnershipWith } from '../../../services/delivery-partners';
import { DeliveryPartnerCard } from '../delivery-partner-card';
import { type DeliveryData, DeliveryWorkspace, type PartnerWork, partnerStats } from '../delivery-workspace';

type State = 'loading' | 'error' | 'no-provider' | 'ready';

// Delivery provider · Partner companies: the companies whose orders and rentals you deliver.
// Integration 2026-12-09 (Ahmad, P1). Rework 2026-12-10: partner cards with each company's active and
// delivered counts and what you earned from it, busiest first.
@Component({
  selector: 'app-delivery-partner-companies',
  imports: [DatePipe, RouterLink, DeliveryPartnerCard, UiPageHeader, UiIcon, UiEmptyState, UiPager],
  templateUrl: './delivery-partner-companies.html',
  styleUrls: ['../../company/dashboard.css', '../../company/dashboard-kit.css', '../delivery.css'],
})
export class DeliveryPartnerCompanies {
  private readonly workspace = inject(DeliveryWorkspace);

  protected readonly state = signal<State>('loading');
  protected readonly data = signal<DeliveryData | null>(null);
  private readonly work = signal<PartnerWork[]>([]);
  /** False when the orders and rentals couldn't be read: the cards then show no figures. */
  protected readonly figuresLoaded = signal(true);

  protected readonly partners = computed(() => {
    const byId = new Map(this.work().map((w) => [w.company.id, partnerStats(w)]));
    return (this.data()?.partners ?? [])
      .map((company) => ({ company, stats: byId.get(company.id) ?? null }))
      .sort((a, b) => (b.stats?.open ?? 0) - (a.stats?.open ?? 0) || (b.stats?.earned ?? 0) - (a.stats?.earned ?? 0));
  });
  protected readonly pagedPartners = pagedList(this.partners, 9);

  constructor() {
    void this.load();
  }

  protected since(company: Company): string | undefined {
    return partnershipWith(company, this.data()?.provider.id ?? '')?.respondedAt;
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    try {
      const data = await this.workspace.load();
      this.data.set(data);
      if (!data) {
        this.state.set('no-provider');
        return;
      }
      try {
        this.work.set(await this.workspace.work(data));
        this.figuresLoaded.set(true);
      } catch {
        this.work.set([]);
        this.figuresLoaded.set(false);
      }
      this.state.set('ready');
    } catch {
      this.state.set('error');
    }
  }
}
