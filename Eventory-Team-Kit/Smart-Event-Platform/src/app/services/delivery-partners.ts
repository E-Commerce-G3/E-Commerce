import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Category } from '../models/category';
import type { Company, DeliveryPartnership } from '../models/company';
import { CurrentCompany } from '../shared/current-company';
import { AuthService } from './auth';
import { CategoryService } from './categories-api';
import { CompaniesApi } from './companies-api';

export const DELIVERY_CATEGORY_NAME = 'Delivery';

export function isDeliveryCategory(category: Pick<Category, 'name' | 'type'>): boolean {
  return category.type === 'service' && category.name.trim().toLowerCase() === DELIVERY_CATEGORY_NAME.toLowerCase();
}

export function partnershipWith(company: Company, providerId: string): DeliveryPartnership | undefined {
  return company.deliveryPartnerships?.find(partner => partner.providerId === providerId);
}

@Injectable({ providedIn: 'root' })
export class DeliveryPartners {
  private readonly categories = inject(CategoryService);
  private readonly companies = inject(CompaniesApi);
  private readonly auth = inject(AuthService);
  private readonly currentCompany = inject(CurrentCompany);
  private readonly saving = new Set<string>();

  async deliveryCategoryId(): Promise<string | null> {
    const categories = await firstValueFrom(this.categories.getCategories());
    return categories.find(isDeliveryCategory)?.id ?? null;
  }

  async isDeliveryProvider(company: Company | null): Promise<boolean> {
    return !!company?.categoryId && company.categoryId === await this.deliveryCategoryId();
  }

  async seller(): Promise<Company> {
    const access = await this.auth.sessionAccess();
    const company = await this.currentCompany.company();
    if (access?.account?.accountType !== 'company' || !company || company.userId !== access.user.uid) {
      throw new Error('Sign in with your equipment company account.');
    }
    return company;
  }

  async provider(): Promise<Company> {
    const access = await this.auth.sessionAccess();
    const company = await this.currentCompany.company();
    if (access?.account?.accountType !== 'serviceProvider' || !company || company.userId !== access.user.uid
      || !(await this.isDeliveryProvider(company))) {
      throw new Error('Sign in with your delivery provider account.');
    }
    return company;
  }

  async directory() {
    const [categoryId, companies] = await Promise.all([
      this.deliveryCategoryId(), firstValueFrom(this.companies.getCompanies()),
    ]);
    const providers = companies.filter(company => company.status === 'visible' && company.categoryId === categoryId);
    return { companies, providers };
  }

  async approved(companyId: string): Promise<Company[]> {
    const { companies, providers } = await this.directory();
    const seller = companies.find(company => company.id === companyId);
    return seller ? providers.filter(provider => partnershipWith(seller, provider.id)?.status === 'approved') : [];
  }

  async request(providerId: string): Promise<Company> {
    const seller = await this.seller();
    return this.update(seller.id, async latest => {
      const { providers } = await this.directory();
      if (providerId === latest.id || !providers.some(provider => provider.id === providerId)) {
        throw new Error('Choose an available delivery provider.');
      }
      if (partnershipWith(latest, providerId)) throw new Error('You already requested this partnership.');
      return [...(latest.deliveryPartnerships ?? []), { providerId, status: 'pending', requestedAt: new Date().toISOString() }];
    });
  }

  async respond(companyId: string, accept: boolean): Promise<Company> {
    const provider = await this.provider();
    return this.update(companyId, async seller => {
      const current = partnershipWith(seller, provider.id);
      if (current?.status !== 'pending') throw new Error('This request is no longer pending.');
      return (seller.deliveryPartnerships ?? []).map(partner => partner.providerId === provider.id
        ? { ...partner, status: accept ? 'approved' : 'rejected', respondedAt: new Date().toISOString() }
        : partner);
    });
  }

  private async update(
    companyId: string, change: (company: Company) => Promise<DeliveryPartnership[]>,
  ): Promise<Company> {
    if (this.saving.has(companyId)) throw new Error('Another partnership update is in progress.');
    this.saving.add(companyId);
    try {
      const latest = await firstValueFrom(this.companies.getCompanyById(companyId));
      if (!latest || latest.id !== companyId) throw new Error('The company is unavailable.');
      const deliveryPartnerships = await change(latest);
      const saved = await firstValueFrom(this.companies.updateCompany(companyId, { deliveryPartnerships }));
      if (JSON.stringify(saved.deliveryPartnerships) !== JSON.stringify(deliveryPartnerships)) {
        throw new Error('The partnership could not be verified. Refresh to check the saved request.');
      }
      return saved;
    } finally {
      this.saving.delete(companyId);
    }
  }
}
