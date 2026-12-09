import { describe, expect, it } from 'vitest';
import type { Cart } from '../models/cart';
import { advanceDelivery, openDelivery, readDeliveryAddress, reassignDelivery } from '../models/delivery';
import { buildLine } from '../pages/commerce/cart-pricing';
import { summarizePurchase } from '../pages/commerce/checkout/checkout-pricing';
import { readDeliveryPartnerships } from './company-api-dto';
import { quoteRental } from './rental-rules';

const address = { city: 'Amman', area: 'Shmeisani', street: 'Fixture Street', building: '12B' };
const now = '2026-12-09T12:00:00.000Z';

describe('delivery checkout and fulfillment', () => {
  it('requires each address field and trims the snapshot', () => {
    expect(readDeliveryAddress({ ...address, area: ' ' })).toBeNull();
    expect(readDeliveryAddress({ ...address, building: ' 12B ' })).toEqual(address);
  });

  it('groups one seller separately by provider and uses merchandise subtotals', () => {
    const items = ['a', 'b', 'c'].map(productId => ({ productId, quantity: 2 }));
    const cart: Cart = {
      id: 'cart', customerId: 'customer', createdAt: now, type: 'sale',
      items, quantity: 6, rentalDates: null,
    };
    const lines = items.map((item, i) => buildLine(cart, item, [cart], {
      id: item.productId, companyId: 'seller', name: item.productId, offerType: 'sale',
      salePrice: 25, dailyRentalPrice: 0, quantity: 10, deliveryProviderId: i === 2 ? 'p2' : 'p1',
    }, 10));
    const quote = summarizePurchase(lines);
    expect(quote.valid).toBe(true);
    expect(quote.sellers.map(seller => [seller.deliveryProviderId, seller.subtotal, seller.deliveryFee]))
      .toEqual([['p1', 100, 15], ['p2', 50, 7.5]]);
    expect(quote.total).toBe(172.5);
    expect(summarizePurchase(lines.map(line => ({ ...line, product: { ...line.product!, deliveryProviderId: '' } }))).valid)
      .toBe(false);
  });

  it('charges rental delivery for the full duration and excludes the deposit', () => {
    const quote = quoteRental({ dailyRentalPrice: 10, weeklyRentalPrice: 50 }, {
      startDate: '2026-12-09', endDate: '2026-12-16', quantity: 2,
    });
    expect(quote).toMatchObject({ days: 8, rentalCost: 120, deliveryFee: 18, deposit: 24, totalPrice: 138, totalDue: 162 });
  });

  it('preserves the fee and rejection on reassignment and enforces the delivery steps', () => {
    const requested = { ...openDelivery('p1', address, 100, 15), status: 'requested' as const };
    expect(() => advanceDelivery(requested, 'ship', now)).toThrow();
    const rejected = advanceDelivery(requested, 'reject', now);
    expect(() => reassignDelivery(rejected, 'p1')).toThrow();
    const replacement = reassignDelivery(rejected, 'p2');
    expect(replacement).toMatchObject({
      status: 'requested', providerId: 'p2', subtotal: 100, address, fee: 15,
      rejected: [{ providerId: 'p1', rejectedAt: now }],
    });
    const accepted = advanceDelivery(replacement, 'accept', now);
    expect(() => advanceDelivery(accepted, 'deliver', now)).toThrow();
    const shipped = advanceDelivery(accepted, 'ship', now);
    const delivered = advanceDelivery(shipped, 'deliver', now);
    expect(advanceDelivery(delivered, 'receive', now).status).toBe('received');
  });

  it('requires a provider decision for legacy automatic partnerships', () => {
    const legacy = { providerId: 'p1', status: 'accepted', requestedAt: now, respondedAt: now };
    expect(readDeliveryPartnerships(JSON.stringify(legacy))).toEqual([
      { providerId: 'p1', status: 'pending', requestedAt: now },
    ]);
    expect(readDeliveryPartnerships([{ ...legacy, respondedAt: '2026-12-09T12:30:00.000Z' }])[0].status)
      .toBe('approved');
  });
});
