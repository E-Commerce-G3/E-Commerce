import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Company } from '../../models/company';
import type { Delivery, DeliveryStatus, ProviderDeliveryAction } from '../../models/delivery';
import type { DeliveryKind } from '../../services/delivery-workflow';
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

export type Stage = 'todo' | 'out' | 'done';

export interface DeliveryRow {
  key: string;
  id: string;
  kind: DeliveryKind;
  reference: string;
  company: string;
  items: string;
  when: string;
  delivery: Delivery;
  stage: Stage;
  /** The steps the delivery provider can take now (DeliveryWorkflow actions). */
  actions: { action: ProviderDeliveryAction; label: string }[];
}

/** Delivery status → stage tab. Only statuses the workspace assigns to a provider appear. */
const STAGES: Partial<Record<DeliveryStatus, Stage>> = {
  requested: 'todo',
  accepted: 'todo',
  shipped: 'out',
  delivered: 'done',
  received: 'done',
};
const ACTIONS: Partial<Record<DeliveryStatus, DeliveryRow['actions']>> = {
  requested: [{ action: 'accept', label: 'Accept delivery' }, { action: 'reject', label: 'Reject' }],
  accepted: [{ action: 'ship', label: 'Mark shipped' }],
  shipped: [{ action: 'deliver', label: 'Mark delivered' }],
};

/** The provider's steps in order; the job card's progress bar and "Step n of 5" use it. */
export const DELIVERY_STEPS: { status: DeliveryStatus; label: string }[] = [
  { status: 'requested', label: 'New' },
  { status: 'accepted', label: 'Accepted' },
  { status: 'shipped', label: 'On the way' },
  { status: 'delivered', label: 'Delivered' },
  { status: 'received', label: 'Receipt confirmed' },
];

/** One row per assigned order or rental delivery (dashboard, Deliveries, Earnings). */
export function rowsOf(work: PartnerWork): DeliveryRow[] {
  const row = (kind: DeliveryKind, id: string, items: string, when: string, delivery: Delivery): DeliveryRow => ({
    key: `${kind}-${id}`,
    id,
    kind,
    reference: `${kind === 'order' ? 'Order' : 'Rental'} #${id}`,
    company: work.company.name,
    items,
    when,
    delivery,
    stage: STAGES[delivery.status] ?? 'todo',
    actions: ACTIONS[delivery.status] ?? [],
  });
  return [
    ...work.orders.map((o) =>
      row('order', o.id, o.items.map((i) => `${i.productName} × ${i.quantity}`).join(', '), o.createdAt ?? '', o.delivery),
    ),
    ...work.rentals.map((r) =>
      row('rental', r.id, `${r.productName || 'Product unavailable'} × ${r.quantity}`, r.deliveryDate || r.startDate, r.delivery),
    ),
  ];
}

/** When a finished delivery was completed (receipt, else delivery, else its date). */
export function doneAt(row: DeliveryRow): string {
  return row.delivery.receivedAt ?? row.delivery.deliveredAt ?? row.when;
}

/** Open, delivered and earned figures for one partner (partner cards). */
export function partnerStats(work: PartnerWork): { open: number; done: number; earned: number } {
  const rows = rowsOf(work);
  return {
    open: rows.filter((r) => r.actions.length).length,
    done: rows.filter((r) => delivered(r.delivery)).length,
    earned: partnerEarnings(work).share,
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
