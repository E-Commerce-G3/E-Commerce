import { UiEmptyState, UiIcon, UiPageHeader, UiSheet, UiSkeletonGrid } from '../../../shared/ui';
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Company } from '../../../models/company';
import { DeliveryPartners } from '../../../services/delivery-partners';
import { DELIVERY_SHARE_RATE } from '../../../services/delivery-pricing';
import { CurrentCompany } from '../../../shared/current-company';

type State = 'loading' | 'error' | 'no-company' | 'ready';

// Company · Delivery partner: choose the delivery provider that prepares and delivers this
// company's orders and rentals. The provider accepts or declines; one partner at a time.
// Integration 2026-12-09 (Ahmad, P1).
@Component({
  selector: 'app-company-delivery-partner',
  imports: [DatePipe, RouterLink, UiPageHeader, UiIcon, UiSheet, UiEmptyState, UiSkeletonGrid],
  templateUrl: './company-delivery-partner.html',
  styleUrls: ['../dashboard.css', './company-delivery-partner.css'],
})
export class CompanyDeliveryPartner {
  private readonly currentCompany = inject(CurrentCompany);
  private readonly partners = inject(DeliveryPartners);

  protected readonly percent = Math.round(DELIVERY_SHARE_RATE * 100);
  protected readonly state = signal<State>('loading');
  protected readonly company = signal<Company | null>(null);
  protected readonly providers = signal<Company[]>([]);
  protected readonly saving = signal(false);
  protected readonly notice = signal('');
  protected readonly actionError = signal('');
  protected readonly confirmEnd = signal(false);

  protected readonly partnership = computed(() => this.company()?.deliveryPartner ?? null);
  protected readonly partner = computed(() => {
    const id = this.partnership()?.providerId;
    return this.providers().find((p) => p.id === id) ?? null;
  });

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    try {
      const [company, providers] = await Promise.all([this.currentCompany.company(), this.partners.providers()]);
      this.company.set(company);
      this.providers.set(providers);
      this.state.set(company ? 'ready' : 'no-company');
    } catch {
      this.state.set('error');
    }
  }

  protected async choose(provider: Company): Promise<void> {
    const company = this.company();
    if (!company || this.saving()) return;
    await this.save(() => this.partners.request(company, provider), `Request sent to ${provider.name}.`);
  }

  protected async clear(): Promise<void> {
    const company = this.company();
    if (!company || this.saving()) return;
    const accepted = this.partnership()?.status === 'accepted';
    this.confirmEnd.set(false);
    await this.save(
      () => this.partners.clear(company),
      accepted ? 'The partnership has ended.' : 'The request was withdrawn.',
    );
  }

  private async save(write: () => Promise<Company>, message: string): Promise<void> {
    this.saving.set(true);
    this.notice.set('');
    this.actionError.set('');
    try {
      this.company.set(await write());
      this.notice.set(message);
    } catch (error) {
      this.actionError.set(error instanceof Error ? error.message : 'Nothing was changed. Try again.');
      await this.load();
    } finally {
      this.saving.set(false);
    }
  }
}
