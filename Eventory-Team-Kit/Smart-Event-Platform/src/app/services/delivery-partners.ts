// Delivery partnerships (integration 2026-12-09, decided by Ahmad, P1).
// - A delivery provider is a service provider whose `companies.categoryId` is the service category
//   named "Delivery" (Administration API, Ruaa).
// - A company (seller) sends a request to one delivery provider; the provider accepts or declines.
//   The request lives on the company's record as `deliveryPartner` (Amani's CompaniesApi).
// - Customers pay the company's price + 15%; the 15% is the partner's share (delivery-pricing.ts).
// MockAPI gives no security or atomic writes: each write re-reads the record first.
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Category } from '../models/category';
import type { Company, DeliveryPartnership } from '../models/company';
import { CategoryService } from './categories-api';
import { CompaniesApi } from './companies-api';

export const DELIVERY_CATEGORY_NAME = 'Delivery';

export function isDeliveryCategory(category: Pick<Category, 'name' | 'type'>): boolean {
  return category.type === 'service' && category.name.trim().toLowerCase() === DELIVERY_CATEGORY_NAME.toLowerCase();
}

export class PartnershipChangedError extends Error {
  constructor() {
    super('This partnership changed since the page loaded. Refresh and try again.');
  }
}

@Injectable({ providedIn: 'root' })
export class DeliveryPartners {
  private readonly categoriesApi = inject(CategoryService);
  private readonly companiesApi = inject(CompaniesApi);

  /** The "Delivery" service category id, or null when it doesn't exist yet. */
  async deliveryCategoryId(): Promise<string | null> {
    const categories = await firstValueFrom(this.categoriesApi.getCategories());
    return categories.find(isDeliveryCategory)?.id ?? null;
  }

  async isDeliveryProvider(company: Company | null): Promise<boolean> {
    if (!company?.categoryId) return false;
    return company.categoryId === (await this.deliveryCategoryId());
  }

  /** Delivery providers a company can choose: visible listings (approved accounts) only. */
  async providers(): Promise<Company[]> {
    const categoryId = await this.deliveryCategoryId();
    if (!categoryId) return [];
    const companies = await firstValueFrom(this.companiesApi.getCompanies());
    return companies.filter((c) => c.categoryId === categoryId && c.status === 'visible');
  }

  /** Companies that asked this provider, in any status. */
  async companiesOf(providerId: string): Promise<Company[]> {
    const companies = await firstValueFrom(this.companiesApi.getCompanies());
    return companies.filter((c) => c.deliveryPartner?.providerId === providerId);
  }

  /** A company asks a provider. Replaces any earlier request or partnership. */
  async request(company: Company, provider: Company): Promise<Company> {
    const latest = await this.fresh(company.id);
    if (!sameRequest(latest.deliveryPartner, company.deliveryPartner)) throw new PartnershipChangedError();
    const deliveryPartner: DeliveryPartnership = {
      providerId: provider.id,
      status: 'pending',
      requestedAt: new Date().toISOString(),
    };
    return firstValueFrom(this.companiesApi.updateCompany(company.id, { deliveryPartner }));
  }

  /** A company withdraws its request or ends the partnership. */
  async clear(company: Company): Promise<Company> {
    const latest = await this.fresh(company.id);
    if (!sameRequest(latest.deliveryPartner, company.deliveryPartner)) throw new PartnershipChangedError();
    return firstValueFrom(this.companiesApi.updateCompany(company.id, { deliveryPartner: null }));
  }

  /** The provider accepts or declines a pending request addressed to it. */
  async respond(companyId: string, providerId: string, accept: boolean): Promise<Company> {
    const latest = await this.fresh(companyId);
    const current = latest.deliveryPartner;
    if (!current || current.providerId !== providerId || current.status !== 'pending') {
      throw new PartnershipChangedError();
    }
    const deliveryPartner: DeliveryPartnership = {
      ...current,
      status: accept ? 'accepted' : 'declined',
      respondedAt: new Date().toISOString(),
    };
    return firstValueFrom(this.companiesApi.updateCompany(companyId, { deliveryPartner }));
  }

  private async fresh(companyId: string): Promise<Company> {
    const company = await firstValueFrom(this.companiesApi.getCompanyById(companyId));
    if (!company) throw new PartnershipChangedError();
    return company;
  }
}

function sameRequest(a: DeliveryPartnership | null | undefined, b: DeliveryPartnership | null | undefined): boolean {
  return (a?.providerId ?? '') === (b?.providerId ?? '')
    && (a?.status ?? '') === (b?.status ?? '')
    && (a?.requestedAt ?? '') === (b?.requestedAt ?? '');
}
