import { Component, computed, signal } from '@angular/core';

type TransactionType = 'orders' | 'rentals';

@Component({
  selector: 'app-admin-manage-orders-rentals',
  templateUrl: './admin-manage-orders-rentals.html',
  styleUrl: './admin-manage-orders-rentals.css',
})
export class AdminManageOrdersRentals {
  protected readonly transactionTypes = [
    {
      key: 'orders',
      label: 'Orders',
      resource: 'orders',
      description: 'Monitor purchase transactions across the marketplace.',
      columns: ['Order ID', 'Customer ID', 'Items', 'Total (JOD)', 'Status', 'Event ID'],
    },
    {
      key: 'rentals',
      label: 'Rentals',
      resource: 'rentals',
      description: 'Monitor equipment rental transactions and their agreed dates.',
      columns: [
        'Rental ID',
        'Customer ID',
        'Company ID',
        'Product ID',
        'Quantity',
        'Rental dates',
        'Total (JOD)',
        'Status',
      ],
    },
  ] as const;

  protected readonly activeType = signal<TransactionType>('orders');
  protected readonly activeTransaction = computed(
    () => this.transactionTypes.find((type) => type.key === this.activeType()) ?? this.transactionTypes[0],
  );

  protected selectType(type: TransactionType): void {
    this.activeType.set(type);
  }
}
