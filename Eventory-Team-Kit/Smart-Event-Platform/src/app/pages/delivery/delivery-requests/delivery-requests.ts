import { UiEmptyState, UiIcon, UiPageHeader, UiSheet } from '../../../shared/ui';
import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import type { Company } from '../../../models/company';
import { DeliveryPartners, partnershipWith } from '../../../services/delivery-partners';
import { DELIVERY_SHARE_RATE } from '../../../services/delivery-pricing';
import { DeliveryPartnerCard } from '../delivery-partner-card';
import { type DeliveryData, DeliveryWorkspace } from '../delivery-workspace';

type State = 'loading' | 'error' | 'no-provider' | 'ready';

// Delivery provider · Partner requests: accept or decline a company's request.
// Integration 2026-12-09 (Ahmad, P1). Rework 2026-12-10: partner cards, what accepting means, and a
// confirmation before declining.
@Component({
  selector: 'app-delivery-requests',
  imports: [DatePipe, DeliveryPartnerCard, UiPageHeader, UiIcon, UiEmptyState, UiSheet],
  templateUrl: './delivery-requests.html',
  styleUrls: ['../../company/dashboard.css', '../../company/dashboard-kit.css', '../delivery.css'],
})
export class DeliveryRequests {
  private readonly workspace = inject(DeliveryWorkspace);
  private readonly partners = inject(DeliveryPartners);

  protected readonly percent = Math.round(DELIVERY_SHARE_RATE * 100);
  protected readonly state = signal<State>('loading');
  protected readonly data = signal<DeliveryData | null>(null);
  protected readonly savingId = signal('');
  protected readonly notice = signal('');
  protected readonly actionError = signal('');
  /** Request waiting for the decline confirmation. */
  protected readonly declining = signal<Company | null>(null);

  constructor() {
    void this.load();
  }

  protected requestedAt(company: Company): string | undefined {
    return partnershipWith(company, this.data()?.provider.id ?? '')?.requestedAt;
  }

  protected respondedAt(company: Company): string | undefined {
    return partnershipWith(company, this.data()?.provider.id ?? '')?.respondedAt;
  }

  protected async load(showLoading = true): Promise<void> {
    if (showLoading) this.state.set('loading');
    try {
      const data = await this.workspace.load();
      this.data.set(data);
      this.state.set(data ? 'ready' : 'no-provider');
    } catch {
      this.state.set('error');
    }
  }

  protected async respond(company: Company, accept: boolean): Promise<void> {
    this.declining.set(null);
    const provider = this.data()?.provider;
    if (!provider || this.savingId()) return;
    this.savingId.set(company.id);
    this.notice.set('');
    this.actionError.set('');
    try {
      await this.partners.respond(company.id, accept);
      this.notice.set(
        accept
          ? `${company.name} is now your partner. Their deliveries will show up on your dashboard.`
          : `You declined the request from ${company.name}.`,
      );
    } catch (error) {
      this.actionError.set(error instanceof Error ? error.message : 'The request was not updated. Try again.');
    } finally {
      this.savingId.set('');
      await this.load(false);
    }
  }
}
