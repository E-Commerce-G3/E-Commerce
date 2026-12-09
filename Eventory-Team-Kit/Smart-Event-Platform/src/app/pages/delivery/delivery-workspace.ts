// Delivery provider dashboard data (integration 2026-12-09, decided by Ahmad, P1).
// One loader for the delivery pages: the signed-in provider, the companies that asked it, and the
// orders and rentals of its accepted partners. Work counts from the day the partnership was
// accepted; earlier work belonged to no partner. Reads the owners' services only (Amani's
// companies, Ahmad's orders, Ghaith's rentals, and Saif's products).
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
import { CompaniesApi } from '../../services/companies-api';
import { todayIso } from '../../services/rental-rules';
import { CompanyOrderUpdates } from '../company/company-manage-orders/company-order-updates';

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

/** Committed orders created since the partnership was accepted. */
export function earningOrders(work: PartnerWork): Order[] {
  return work.orders.filter((o) => isCommittedOrder(o) && (o.createdAt ?? '') >= work.since);
}

/** Earning rentals that start on or after the day the partnership was accepted. */
export function earningRentals(work: PartnerWork): Rental[] {
  return work.rentals.filter((r) => EARNING_RENTALS.includes(r.status) && (r.startDate ?? '') >= work.since.slice(0, 10));
}

/** Work still to do belongs to the current partner, however old the order or rental is. */
const OPEN_ORDERS = ['confirmed', 'shipped'];
const OPEN_RENTALS = ['approved', 'delivered'];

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
  private readonly companiesApi = inject(CompaniesApi);
  private readonly orderUpdates = inject(CompanyOrderUpdates);

  /** Ship or deliver a partner's order (same checks as Manage Orders, partner access). */
  async advanceOrder(order: Order, target: 'shipped' | 'delivered'): Promise<{ ok: boolean; message: string }> {
    const companyId = order.items[0]?.companyId ?? '';
    const result = await this.orderUpdates.changeAsDeliveryPartner(companyId, order.id, order.status, target);
    return { ok: result.tone === 'success', message: result.messages.join(' ') };
  }

  async advanceRental(rental: Rental, target: 'dispatch' | 'deliver'): Promise<{ ok: boolean; message: string }> {
    const [provider, seller, latest] = await Promise.all([
      this.currentCompany.company(),
      firstValueFrom(this.companiesApi.getCompanyById(rental.companyId)),
      firstValueFrom(this.rentalsApi.getById(rental.id)),
    ]);
    const partner = seller?.deliveryPartner;
    if (!provider || partner?.providerId !== provider.id || partner.status !== 'accepted') {
      return { ok: false, message: 'You are no longer this company’s delivery partner.' };
    }
    if (!latest || latest.companyId !== rental.companyId) return { ok: false, message: 'This rental is no longer available.' };
    if (latest.status === 'delivered') return { ok: true, message: `Rental #${latest.id} is already delivered.` };
    if (latest.status !== 'approved') {
      return { ok: false, message: `Rental #${latest.id} is now ${latest.status}. Refresh and review it.` };
    }
    const changes = target === 'dispatch'
      ? { dispatchedAt: latest.dispatchedAt || new Date().toISOString() }
      : { status: 'delivered' as const, deliveryDate: todayIso() };
    const saved = await firstValueFrom(this.rentalsApi.update(latest.id, changes, 'approved'));
    const reachedTarget = target === 'dispatch' ? !!saved.dispatchedAt : saved.status === 'delivered';
    return reachedTarget
      ? { ok: true, message: `Rental #${saved.id} marked ${target === 'dispatch' ? 'out for delivery' : 'delivered'}.` }
      : { ok: false, message: 'The update could not be confirmed. Refresh to check the rental.' };
  }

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
            orders: orders.filter((o) => OPEN_ORDERS.includes(o.status) || (o.createdAt ?? '') >= since),
            rentals: rentals.filter(
              (r) => r.companyId === company.id
                && (OPEN_RENTALS.includes(r.status) || (r.startDate ?? '') >= since.slice(0, 10)),
            ),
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
