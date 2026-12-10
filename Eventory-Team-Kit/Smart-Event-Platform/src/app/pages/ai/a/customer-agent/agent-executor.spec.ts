import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../../services/auth';
import { BookingCatalog } from '../../../../services/booking-catalog';
import { BookingsApi } from '../../../../services/bookings-api';
import { EventsApi } from '../../../../services/events-api';
import { InventoryApi } from '../../../../services/inventory-api';
import { ProductCatalog } from '../../../../services/product-catalog';
import { AiActions } from '../../../../shared/ai/ai-actions';
import { CommerceCatalog } from '../../../commerce/commerce-catalog';
import { CustomerAgentExecutor } from './agent-executor';
import type { AgentProposal } from './agent-rules';

// The Confirm path, with the owners' services mocked: what is written, under which uid, and that
// nothing is written when a check fails.
const FUTURE = '2099-01-19';
const customer = { user: { uid: 'cust-1' }, isAdmin: false, account: { accountType: 'customer' } };
const service = { id: '2', companyId: '15', name: 'Photography', price: 650, availableDates: [FUTURE] };
const chairs = { id: '32', companyId: '18', deliveryProviderId: '21', name: 'Gold Chiavari Chair', offerType: 'rent', salePrice: 0, dailyRentalPrice: 3, weeklyRentalPrice: 15, quantity: 250, availability: { available: true } };
const dispenser = { ...chairs, id: '60', name: 'Glass Beverage Dispenser', offerType: 'both', salePrice: 32, dailyRentalPrice: 4 };

function proposal(action: AgentProposal['action'], fields: AgentProposal['plan']['fields'], total?: number): AgentProposal {
  return { action, title: 't', lines: [], total, confirmLabel: 'c', handsOverToPayment: false, plan: { action, fields } };
}

describe('CustomerAgentExecutor', () => {
  let access: unknown;
  const bookings = { create: vi.fn(), find: vi.fn(), updateStatus: vi.fn() };
  const events = { create: vi.fn(), findForCustomer: vi.fn() };
  const router = { navigate: vi.fn().mockResolvedValue(true) };
  const cart = { run: vi.fn() };
  const undeliverable = vi.fn();
  let run: (p: AgentProposal) => ReturnType<CustomerAgentExecutor['run']>;

  beforeEach(() => {
    access = customer;
    vi.clearAllMocks();
    bookings.create.mockImplementation(async (b) => ({ ...b, id: '77' }));
    events.create.mockImplementation(async (e) => ({ ...e, id: '9' }));
    undeliverable.mockResolvedValue(new Set());
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { sessionAccess: async () => access } },
        { provide: BookingCatalog, useValue: { item: async (_r: string, id: string) => (id === '2' ? service : null), packages: async () => [] } },
        { provide: BookingsApi, useValue: bookings },
        { provide: EventsApi, useValue: events },
        { provide: ProductCatalog, useValue: { getById: (id: string) => of(id === '32' ? chairs : id === '60' ? dispenser : null) } },
        { provide: InventoryApi, useValue: {
          validateRental: async () => ({ approved: true, issues: [] }),
          readForProducts: () => of(new Map([['60', { saleAvailable: 5 }]])),
        } },
        { provide: CommerceCatalog, useValue: { undeliverable } },
        { provide: AiActions, useValue: cart },
        { provide: Router, useValue: router },
      ],
    });
    const executor = TestBed.inject(CustomerAgentExecutor);
    run = (p) => executor.run(p);
  });

  const booking = { kind: 'service' as const, itemId: '2', date: FUTURE, time: '17:00', guests: 150, eventType: 'Wedding', location: 'Dead Sea' };

  it('sends a pending booking request under the signed-in customer, at the listing price', async () => {
    const out = await run(proposal('book', booking, 650));
    expect(out.status).toBe('done');
    expect(bookings.create).toHaveBeenCalledWith(expect.objectContaining({
      customerId: 'cust-1', providerId: '15', itemId: '2', bookingType: 'service', date: FUTURE, time: '17:00', guests: 150, price: 650, status: 'pending',
    }));
  });

  it('asks again instead of booking when the price changed', async () => {
    const out = await run(proposal('book', booking, 600));
    expect(out).toEqual(expect.objectContaining({ status: 'changed', total: 650 }));
    expect(bookings.create).not.toHaveBeenCalled();
  });

  it('refuses a date the provider no longer lists', async () => {
    const out = await run(proposal('book', { ...booking, date: '2099-01-20' }, 650));
    expect(out.status).toBe('failed');
    expect(bookings.create).not.toHaveBeenCalled();
  });

  it('sends a signed-out visitor to log in and writes nothing', async () => {
    access = null;
    expect((await run(proposal('book', booking, 650))).status).toBe('login');
    expect((await run(proposal('create_event', { name: 'x' }))).status).toBe('login');
    expect(bookings.create).not.toHaveBeenCalled();
    expect(events.create).not.toHaveBeenCalled();
  });

  it('refuses company accounts', async () => {
    access = { ...customer, account: { accountType: 'company' } };
    expect((await run(proposal('book', booking, 650))).status).toBe('failed');
    expect(bookings.create).not.toHaveBeenCalled();
  });

  it('cancels only the customer\'s own open booking', async () => {
    bookings.find.mockResolvedValue({ id: '5', customerId: 'someone-else', status: 'pending' });
    expect((await run(proposal('cancel_booking', { bookingId: '5' }))).status).toBe('failed');
    expect(bookings.updateStatus).not.toHaveBeenCalled();
    bookings.find.mockResolvedValue({ id: '5', customerId: 'cust-1', status: 'pending' });
    expect((await run(proposal('cancel_booking', { bookingId: '5' }))).status).toBe('done');
    expect(bookings.updateStatus).toHaveBeenCalledWith('5', 'cancelled');
  });

  it('creates the event with the Create Event form\'s fields', async () => {
    const out = await run(proposal('create_event', { name: 'Graduation', eventType: 'Graduation', date: FUTURE, location: 'Amman', guests: 80, budget: 1500 }));
    expect(out.status).toBe('done');
    expect(events.create).toHaveBeenCalledWith({
      customerId: 'cust-1', name: 'Graduation', type: 'Graduation', date: FUTURE, location: 'Amman', attendees: 80, budget: 1500, description: '', requirements: [],
    });
  });

  it('hands a rental to Rental Checkout instead of paying', async () => {
    // 20 chairs × 3 days × 3 JOD = 180, + 27 delivery + 36 deposit = 243.
    const out = await run(proposal('rent', { productId: '32', quantity: 20, startDate: '2099-02-12', endDate: '2099-02-14' }, 243));
    expect(out.status).toBe('done');
    expect(router.navigate).toHaveBeenCalledWith(['/rentals/checkout'], { queryParams: { productId: '32', startDate: '2099-02-12', endDate: '2099-02-14', quantity: 20 } });
  });

  it('adds to the cart only when stock and delivery allow it', async () => {
    cart.run.mockResolvedValue('Added 3 to your cart.');
    expect((await run(proposal('buy', { productId: '60', quantity: 9 }, 331.2))).status).toBe('failed');
    undeliverable.mockResolvedValue(new Set(['60']));
    expect((await run(proposal('buy', { productId: '60', quantity: 3 }, 110.4))).status).toBe('failed');
    expect(cart.run).not.toHaveBeenCalled();
    undeliverable.mockResolvedValue(new Set());
    expect((await run(proposal('buy', { productId: '60', quantity: 3 }, 110.4))).status).toBe('done');
    expect(cart.run).toHaveBeenCalledWith({ type: 'addToCart', label: 'Add to cart', productId: '60', quantity: 3 });
  });
});
