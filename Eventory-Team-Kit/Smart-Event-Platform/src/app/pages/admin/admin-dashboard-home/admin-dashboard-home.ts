import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CategoryService } from '../../../services/categories-api';

@Component({
  selector: 'app-admin-dashboard-home',
  imports: [RouterLink],
  templateUrl: './admin-dashboard-home.html',
  styleUrl: './admin-dashboard-home.css',
})
export class AdminDashboardHome {
  protected readonly categoriesLoading = signal(true);
  protected readonly categoryCount = signal<number | null>(null);
  protected readonly categoryError = signal('');

  protected readonly unavailableStats = [
    { label: 'Users', initials: 'US', source: 'Auth API · Abdallah', reason: 'The profile model and API service are not integrated in this branch.' },
    { label: 'Companies', initials: 'CO', source: 'Companies API · Amani', reason: 'The company model and API service are not integrated in this branch.' },
    { label: 'Products', initials: 'PR', source: 'Products API · Saif', reason: 'The product model and API service are not integrated in this branch.' },
    { label: 'Services', initials: 'SE', source: 'Services API · Lujain', reason: 'The service model and API service are not integrated in this branch.' },
    { label: 'Venues', initials: 'VE', source: 'Venues & Catering API · Lujain', reason: 'The venue model and API service are not integrated in this branch.' },
    { label: 'Orders', initials: 'OR', source: 'Commerce API · Ahmad', reason: 'The order model and API service are not integrated in this branch.' },
    { label: 'Rentals', initials: 'RE', source: 'Rental API · Ghaith', reason: 'The rental model and API service are not available in local or remote team branches.' },
    { label: 'Bookings', initials: 'BK', source: 'Booking & Events API · Abdallah', reason: 'The booking model and API service are not integrated in this branch.' },
    { label: 'Pending company approvals', initials: 'AP', source: 'Firebase RTDB · Abdallah', reason: 'The Firebase RTDB account-status service and admin guard are not integrated in this branch.' },
    { label: 'Sales', initials: 'JD', source: 'Orders API · Ahmad', reason: 'The order service and approved sales calculation are not integrated in this branch.' },
  ] as const;

  protected readonly quickLinks = [
    { label: 'Manage Categories', route: '/admin/categories', initials: 'CA' },
    { label: 'Manage Users', route: '/admin/users', initials: 'US' },
    { label: 'Manage Companies', route: '/admin/companies', initials: 'CO' },
    { label: 'Manage Products', route: '/admin/products', initials: 'PR' },
    { label: 'Services & Venues', route: '/admin/services-venues', initials: 'SV' },
    { label: 'Orders & Rentals', route: '/admin/orders-rentals', initials: 'OR' },
    { label: 'Manage Bookings', route: '/admin/bookings', initials: 'BK' },
    { label: 'Reports', route: '/admin/reports', initials: 'RE' },
  ] as const;

  constructor(private readonly categoryService: CategoryService) {
    this.loadCategories();
  }

  protected loadCategories(): void {
    this.categoriesLoading.set(true);
    this.categoryError.set('');
    this.categoryCount.set(null);

    this.categoryService.getCategories().subscribe({
      next: (categories) => {
        this.categoryCount.set(categories.length);
        this.categoriesLoading.set(false);
      },
      error: () => {
        this.categoryError.set('Could not load records from the Administration API. Try again.');
        this.categoriesLoading.set(false);
      },
    });
  }
}
