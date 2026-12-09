import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Company } from '../../models/company';
import type { Delivery } from '../../models/delivery';
import type { Order } from '../../models/order';
import type { Rental } from '../../models/rental';
import { CurrentCompany } from '../../shared/current-company';
import { DeliveryPartners, partnershipWith } from '../../services/delivery-partners';
import { OrdersApi } from '../../services/orders-api';
import { RentalsApi } from '../../services/rentals-api';

export interface PartnerWork {
  company: Company;
  orders: (Order & { delivery: Delivery })[];
  rentals: (Rental & { delivery: Delivery })[];
}

export interface DeliveryData {
  provider: Company;
  requests: Company[];
  partners: Company[];
  declined: Company[];
}

export function earningOrders(work: PartnerWork) {
  return work.orders.filter(order => order.status !== 'cancelled' && delivered(order.delivery));
}

export function earningRentals(work: PartnerWork) {
  return work.rentals.filter(rental => rental.status !== 'cancelled' && rental.status !== 'rejected' && delivered(rental.delivery));
}

export function delivered(delivery: Delivery): boolean {
  return delivery.status === 'delivered' || delivery.status === 'received';
}

export function partnerEarnings(work: PartnerWork) {
  const records = [...earningOrders(work), ...earningRentals(work)];
  return {
    share: records.reduce((sum, record) => sum + Math.round(record.delivery.fee * 1000), 0) / 1000,
  };
}

@Injectable({ providedIn: 'root' })
export class DeliveryWorkspace {
  private readonly currentCompany = inject(CurrentCompany);
  private readonly partners = inject(DeliveryPartners);
  private readonly orders = inject(OrdersApi);
  private readonly rentals = inject(RentalsApi);

  async load(): Promise<DeliveryData | null> {
    if (!await this.currentCompany.company()) return null;
    const [provider, { companies }] = await Promise.all([this.partners.provider(), this.partners.directory()]);
    const byStatus = (status: string) => companies.filter(company => partnershipWith(company, provider.id)?.status === status);
    return { provider, requests: byStatus('pending'), partners: byStatus('approved'), declined: byStatus('rejected') };
  }

  async work(data: DeliveryData): Promise<PartnerWork[]> {
    const [orders, rentals] = await Promise.all([firstValueFrom(this.orders.list()), firstValueFrom(this.rentals.list())]);
    const assigned = <T extends Order | Rental>(record: T): record is T & { delivery: Delivery } =>
      !!record.delivery && record.delivery.providerId === data.provider.id
      && ['requested', 'accepted', 'shipped', 'delivered', 'received'].includes(record.delivery.status);
    return data.partners.map(company => ({
      company,
      orders: orders.filter(assigned).filter(order => order.items.every(item => item.companyId === company.id)),
      rentals: rentals.filter(assigned).filter(rental => rental.companyId === company.id),
    }));
  }
}
