import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import type { Company } from '../../../models/company';
import { DeliveryPartners } from '../../../services/delivery-partners';
import { CurrentCompany } from '../../../shared/current-company';
import { StatusBadge } from '../../../shared/status-badge/status-badge';

@Component({
  selector: 'app-company-delivery-partner',
  imports: [DatePipe, StatusBadge],
  templateUrl: './company-delivery-partner.html',
  styleUrl: '../../delivery/delivery.css',
})
export class CompanyDeliveryPartner {
  private readonly currentCompany = inject(CurrentCompany);
  private readonly partners = inject(DeliveryPartners);

  protected readonly state = signal<'loading' | 'error' | 'no-company' | 'ready'>('loading');
  protected readonly company = signal<Company | null>(null);
  protected readonly providers = signal<Company[]>([]);
  private readonly directory = signal<Company[]>([]);
  protected readonly saving = signal('');
  protected readonly notice = signal('');
  protected readonly actionError = signal('');

  protected readonly requests = computed(() => (this.company()?.deliveryPartnerships ?? []).map(request => ({
    ...request,
    name: this.directory().find(company => company.id === request.providerId)?.name ?? 'Provider #' + request.providerId,
  })));
  protected readonly approved = computed(() => this.requests().filter(request => request.status === 'approved'));

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    try {
      const [company, { companies, providers }] = await Promise.all([this.currentCompany.company(), this.partners.directory()]);
      this.company.set(company);
      this.directory.set(companies);
      this.providers.set(providers);
      this.state.set(company ? 'ready' : 'no-company');
    } catch {
      this.state.set('error');
    }
  }

  protected requestExists(id: string): boolean {
    return this.requests().some(request => request.providerId === id);
  }

  protected async request(provider: Company): Promise<void> {
    if (!this.company() || this.saving()) return;
    this.saving.set(provider.id);
    this.notice.set('');
    this.actionError.set('');
    try {
      this.company.set(await this.partners.request(provider.id));
      this.notice.set(`Partnership request sent to ${provider.name}.`);
    } catch (error) {
      this.actionError.set(error instanceof Error ? error.message : 'The request could not be sent.');
      await this.load();
    } finally {
      this.saving.set('');
    }
  }
}
