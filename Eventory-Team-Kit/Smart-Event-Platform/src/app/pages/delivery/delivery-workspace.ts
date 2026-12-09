// Delivery provider dashboard data (integration 2026-12-09, decided by Ahmad, P1).
// One loader for the delivery pages: the signed-in provider, the companies that asked it, and the
// orders and rentals of its accepted partners. Work counts from the day the partnership was
// accepted; earlier work belonged to no partner. Reads the owners' services only (Amani's
// companies, Ahmad's orders, Ghaith's rentals, Saif's products); it never writes them.
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Company } from '../../models/company';
import type { Order } from '../../models/order';
import type { Rental } from '../../models/rental';
import { isCommittedOrder } from '../../services/commerce-reporting';
import { DeliveryPartners } from '../../services/delivery-partners';
import { deliveryShare } from '../../services/delivery-pricing';
import { OrdersApi } from '../../services/orders-api';
import { ProductsApi } from '../../services/products-api';
import { RentalsApi } from '../../services/rentals-api';
import { CurrentCompany } from '../../shared/current-company';

export interface PartnerWork {
  company: Company;
  /** ISO date-time the partnership was accepted. */
  since: string;
  orders: Order[];
  rentals: Rental[];
  productNames: Map<string, string>;
  /** False when this partner's orders or rentals could not be read. */
  ok: boolean;
}

export interface DeliveryData {
  provider: Company;
  requests: Company[];
  partners: Company[];
  declined: Company[];
}

/** Rentals that earn: the same statuses as company rental revenue (AGENTS.md, Reporting). */
const EARNING_RENTALS = ['approved', 'delivered', 'returned', 'returnedEarly'];

export function partnerSince(company: Company): string {
  return company.deliveryPartner?.respondedAt ?? company.deliveryPartner?.requestedAt ?? '';
}

export function earningOrders(work: PartnerWork): Order[] {
  return work.orders.filter((o) => isCommittedOrder(o));
}

export function earningRentals(work: PartnerWork): Rental[] {
  return work.rentals.filter((r) => EARNING_RENTALS.includes(r.status));
}

/** Customer total and the provider's 15% share for one partner, summed in fils. */
export function partnerEarnings(work: PartnerWork): { customerTotal: number; share: number } {
  const amounts = [...earningOrders(work), ...earningRentals(work)].map((r) => Number(r.totalPrice) || 0);
  const fils = (jod: number) => Math.round(jod * 1000);
  return {
    customerTotal: amounts.reduce((sum, a) => sum + fils(a), 0) / 1000,
    share: amounts.reduce((sum, a) => sum + fils(deliveryShare(a)), 0) / 1000,
  };
}

@Injectable({ providedIn: 'root' })
export class DeliveryWorkspace {
  private readonly currentCompany = inject(CurrentCompany);
  private readonly partnersApi = inject(DeliveryPartners);
  private readonly ordersApi = inject(OrdersApi);
  private readonly rentalsApi = inject(RentalsApi);
  private readonly productsApi = inject(ProductsApi);

  /** Null when the signed-in account has no single provider record. */
  async load(): Promise<DeliveryData | null> {
    const provider = await this.currentCompany.company();
    if (!provider) return null;
    const companies = await this.partnersApi.companiesOf(provider.id);
    const byStatus = (status: string) => companies.filter((c) => c.deliveryPartner?.status === status);
    return {
      provider,
      requests: byStatus('pending'),
      partners: byStatus('accepted'),
      declined: byStatus('declined'),
    };
  }

  /** Each accepted partner's orders and rentals since the partnership began. */
  async work(partners: readonly Company[]): Promise<PartnerWork[]> {
    return Promise.all(
      partners.map(async (company): Promise<PartnerWork> => {
        const since = partnerSince(company);
        try {
          const [orders, rentals, products] = await Promise.all([
            firstValueFrom(this.ordersApi.listByCompany(company.id)),
            firstValueFrom(this.rentalsApi.listByCompany(company.id)),
            firstValueFrom(this.productsApi.list({ companyId: company.id })).catch(() => []),
          ]);
          return {
            company,
            since,
            orders: orders.filter((o) => (o.createdAt ?? '') >= since),
            rentals: rentals.filter((r) => r.companyId === company.id && (r.startDate ?? '') >= since.slice(0, 10)),
            productNames: new Map(products.map((p) => [p.id, p.name])),
            ok: true,
          };
        } catch {
          return { company, since, orders: [], rentals: [], productNames: new Map(), ok: false };
        }
      }),
    );
  }
}
