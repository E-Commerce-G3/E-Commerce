import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { advanceDelivery, reassignDelivery, type Delivery, type ProviderDeliveryAction } from '../models/delivery';
import { belongsToCompany, type Order } from '../models/order';
import type { Rental } from '../models/rental';
import { AuthService } from './auth';
import { DeliveryPartners } from './delivery-partners';
import { OrdersApi } from './orders-api';
import { todayIso } from './rental-rules';
import { RentalsApi } from './rentals-api';

export type DeliveryKind = 'order' | 'rental';

@Injectable({ providedIn: 'root' })
export class DeliveryWorkflow {
  private readonly auth = inject(AuthService);
  private readonly partners = inject(DeliveryPartners);
  private readonly orders = inject(OrdersApi);
  private readonly rentals = inject(RentalsApi);
  private readonly saving = new Set<string>();

  async handle(kind: DeliveryKind, id: string, action: ProviderDeliveryAction) {
    return this.save(kind, id, async () => {
      const provider = await this.partners.provider();
      const now = new Date().toISOString();
      const update = (record: Order | Rental) => {
        if (!record.delivery || record.delivery.providerId !== provider.id) {
          throw new Error('This delivery is unavailable for your account.');
        }
        return advanceDelivery(record.delivery, action, now);
      };

      if (kind === 'order') {
        return firstValueFrom(this.orders.updateDelivery(id, order => {
          const requiredStatus = action === 'deliver' ? 'shipped' : 'confirmed';
          if (order.status !== requiredStatus) throw new Error('This order has changed.');
          const delivery = update(order);
          return { delivery, ...(action === 'ship' || action === 'deliver' ? { status: delivery.status as 'shipped' | 'delivered' } : {}) };
        }));
      }
      return firstValueFrom(this.rentals.updateDelivery(id, rental => {
        if (rental.status !== 'approved') throw new Error('This rental has changed.');
        const delivery = update(rental);
        if (action === 'ship') return { delivery, dispatchedAt: now };
        if (action === 'deliver') return { delivery, status: 'delivered', deliveryDate: todayIso() };
        return { delivery };
      }));
    });
  }

  async reassign(kind: DeliveryKind, id: string, providerId: string) {
    return this.save(kind, id, async () => {
      const seller = await this.partners.seller();
      const approved = await this.partners.approved(seller.id);
      if (!approved.some(provider => provider.id === providerId)) throw new Error('Choose one of your approved delivery partners.');
      return this.update(kind, id, record => {
        const canReassign = 'items' in record
          ? record.status === 'confirmed' && belongsToCompany(record, seller.id)
          : record.status === 'approved' && record.companyId === seller.id;
        if (!canReassign || !record.delivery) throw new Error('This delivery is no longer available for reassignment.');
        return reassignDelivery(record.delivery, providerId);
      });
    });
  }

  async receive(kind: DeliveryKind, id: string) {
    return this.save(kind, id, async () => {
      const access = await this.auth.sessionAccess();
      if (access?.account?.accountType !== 'customer') throw new Error('Sign in as the customer to confirm receipt.');
      const update = (record: Order | Rental) => {
        if (record.customerId !== access.user.uid || !record.delivery) {
          throw new Error('This delivery is unavailable for your account.');
        }
        return advanceDelivery(record.delivery, 'receive', new Date().toISOString());
      };
      if (kind === 'order') {
        return firstValueFrom(this.orders.updateDelivery(id, order => {
          if (order.status !== 'delivered') throw new Error('This order has changed.');
          return { delivery: update(order), status: 'completed' };
        }));
      }
      return firstValueFrom(this.rentals.updateDelivery(id, rental => {
        if (rental.status !== 'delivered' && rental.status !== 'returned' && rental.status !== 'returnedEarly') {
          throw new Error('This rental has changed.');
        }
        return { delivery: update(rental) };
      }));
    });
  }

  private update(kind: DeliveryKind, id: string, change: (record: Order | Rental) => Delivery) {
    return kind === 'order'
      ? firstValueFrom(this.orders.updateDelivery(id, order => ({ delivery: change(order) })))
      : firstValueFrom(this.rentals.updateDelivery(id, rental => ({ delivery: change(rental) })));
  }

  private async save(kind: DeliveryKind, id: string, change: () => Promise<Order | Rental>) {
    const key = `${kind}:${id}`;
    if (this.saving.has(key)) throw new Error('This delivery is already being updated.');
    this.saving.add(key);
    try {
      return await change();
    } finally {
      this.saving.delete(key);
    }
  }
}
