import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CategoryService } from '../../../services/categories-api';
import { CompaniesApi } from '../../../services/companies-api';
import { OrdersApi } from '../../../services/orders-api';
import { ProductsApi } from '../../../services/products-api';
import { RentalsApi } from '../../../services/rentals-api';
import { AdminManageProducts } from './admin-manage-products';

describe('Admin product moderation', () => {
  const product = { id: '1', name: 'Speaker', description: 'Portable speaker', offerType: 'sale', salePrice: 25 };

  function setup(orders: unknown[] = [], rentals: unknown[] = []) {
    const remove = vi.fn(() => of(product));
    TestBed.configureTestingModule({
      providers: [
        { provide: ProductsApi, useValue: { list: () => of([product]), delete: remove } },
        { provide: CompaniesApi, useValue: { getCompanies: () => of([]) } },
        { provide: CategoryService, useValue: { getCategories: () => of([]) } },
        { provide: OrdersApi, useValue: { list: () => of(orders) } },
        { provide: RentalsApi, useValue: { listByProduct: () => of(rentals) } },
      ],
    });
    const fixture = TestBed.createComponent(AdminManageProducts);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const click = (selector: string) => {
      page.querySelector<HTMLButtonElement>(selector)!.click();
      fixture.detectChanges();
    };
    return { fixture, page, click, remove };
  }

  it('offers only Details and Delete and opens a read-only view', () => {
    const { page, click } = setup();
    const labels = (selector: string) =>
      Array.from(page.querySelectorAll(selector), button => button.textContent?.trim());
    expect(labels('tbody button')).toEqual(['Details', 'Delete']);
    click('tbody button');
    expect(page.querySelector('[role="dialog"]')?.textContent).toContain(product.description);
    expect(labels('.dialog-actions button')).toEqual(['Close']);
    expect(page.querySelector('.dialog :is(input, textarea, select)')).toBeNull();
  });

  it.each([
    { orders: [], rentals: [], allowed: true },
    { orders: [{ status: 'pending', items: [{ productId: product.id }] }], rentals: [], allowed: false },
    { orders: [], rentals: [{ productId: product.id }], allowed: false },
  ])('checks orders $orders and rentals $rentals before deleting', async ({ orders, rentals, allowed }) => {
    const { page, click, remove, fixture } = setup(orders, rentals);
    click('[aria-label="Delete Speaker"]');
    expect(remove).not.toHaveBeenCalled();
    click('.dialog-actions .btn-danger');
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(page.querySelector('.dialog [role="status"]')).toBeNull();
    });
    fixture.detectChanges();
    if (allowed) {
      expect(remove).toHaveBeenCalledWith(product.id);
      expect(page.querySelector('tbody tr')).toBeNull();
    } else {
      expect(remove).not.toHaveBeenCalled();
      expect(page.querySelector('.dialog [role="alert"]')?.textContent).toContain('cannot be deleted');
    }
  });
});
