import { UiEmptyState, UiIcon, UiPageHeader, UiSkeletonGrid } from '../../../shared/ui';
import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import type { Company } from '../../../models/company';
import { DeliveryPartners, partnershipWith } from '../../../services/delivery-partners';
import { type DeliveryData, DeliveryWorkspace } from '../delivery-workspace';

type State = 'loading' | 'error' | 'no-provider' | 'ready';

// Delivery provider · Partner requests: accept or decline a company's request.
// Integration 2026-12-09 (Ahmad, P1).
@Component({
  selector: 'app-delivery-requests',
  imports: [DatePipe, UiPageHeader, UiIcon, UiEmptyState, UiSkeletonGrid],
  templateUrl: './delivery-requests.html',
  styleUrls: ['../../company/dashboard.css', '../delivery.css'],
})
export class DeliveryRequests {
  private readonly workspace = inject(DeliveryWorkspace);
  private readonly partners = inject(DeliveryPartners);

  protected readonly partnershipWith = partnershipWith;
  protected readonly state = signal<State>('loading');
  protected readonly data = signal<DeliveryData | null>(null);
  protected readonly savingId = signal('');
  protected readonly notice = signal('');
  protected readonly actionError = signal('');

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

  protected async respond(company: Company, accept: boolean): Promise<void> {
    const provider = this.data()?.provider;
    if (!provider || this.savingId()) return;
    this.savingId.set(company.id);
    this.notice.set('');
    this.actionError.set('');
    try {
      await this.partners.respond(company.id, accept);
      this.notice.set(
        accept
          ? `${company.name} is now your partner.`
          : `You rejected the request from ${company.name}.`,
      );
    } catch (error) {
      this.actionError.set(error instanceof Error ? error.message : 'The request was not updated. Try again.');
    } finally {
      this.savingId.set('');
      await this.load();
    }
  }
}
