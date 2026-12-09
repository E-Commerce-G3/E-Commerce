import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import type { Cart } from '../../models/cart';
import { CartsApi } from '../../services/carts-api';
import { GuestCart, addItems } from './guest-cart';

describe('addItems', () => {
  it('adds new products and sums quantities for products already in the cart', () => {
    expect(addItems([{ productId: '1', quantity: 2 }], [{ productId: '1', quantity: 3 }, { productId: '2', quantity: 1 }]))
      .toEqual([{ productId: '1', quantity: 5 }, { productId: '2', quantity: 1 }]);
  });
});

describe('GuestCart', () => {
  const saleCart = (items: Cart['items']): Cart =>
    ({ id: 'c1', customerId: 'uid', type: 'sale', rentalDates: null, items, quantity: 0, createdAt: '' });
  let api: { listByCustomer: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };
  let guest: GuestCart;

  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
    api = {
      listByCustomer: vi.fn(),
      create: vi.fn((draft: Cart) => of({ ...draft, id: 'new' })),
      update: vi.fn((id: string, selection: Cart) => of({ ...saleCart(selection.items), id })),
    };
    TestBed.configureTestingModule({ providers: [{ provide: CartsApi, useValue: api }] });
    guest = TestBed.inject(GuestCart);
  });

  it('keeps one line per product in the browser', () => {
    guest.add('1', 1);
    guest.add('1', 2);
    expect(guest.items()).toEqual([{ productId: '1', quantity: 3 }]);
    expect(guest.carts()[0]).toMatchObject({ id: 'guest', customerId: '', type: 'sale', quantity: 3 });
  });

  it('creates the account sale cart when there is none, then clears the guest cart', async () => {
    api.listByCustomer.mockReturnValue(of([]));
    guest.add('1', 2);
    await guest.mergeInto('uid');
    expect(api.create).toHaveBeenCalledWith({ customerId: 'uid', type: 'sale', rentalDates: null, items: [{ productId: '1', quantity: 2 }] });
    expect(guest.items()).toEqual([]);
  });

  it('adds to an existing account cart and does not merge twice', async () => {
    api.listByCustomer.mockReturnValue(of([saleCart([{ productId: '1', quantity: 1 }])]));
    guest.add('1', 2);
    await Promise.all([guest.mergeInto('uid'), guest.mergeInto('uid')]);
    await guest.mergeInto('uid');
    expect(api.update).toHaveBeenCalledTimes(1);
    expect(api.update).toHaveBeenCalledWith('c1', { type: 'sale', rentalDates: null, items: [{ productId: '1', quantity: 3 }] });
  });

  it('keeps the guest cart when the merge fails', async () => {
    api.listByCustomer.mockReturnValue(of([]));
    api.create.mockReturnValue(of({ ...saleCart([]), id: 'new' }));
    guest.add('1', 2);
    await expect(guest.mergeInto('uid')).rejects.toThrow();
    expect(guest.items()).toEqual([{ productId: '1', quantity: 2 }]);
  });
});
