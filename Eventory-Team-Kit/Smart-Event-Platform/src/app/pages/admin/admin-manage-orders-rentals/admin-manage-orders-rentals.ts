import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 57 — Manage Orders & Rentals. Owner: P7 — Ruaa. Task(s): RUA-08 in tasks/ruaa.md.
// TODO(P7 Ruaa): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-admin-manage-orders-rentals',
  imports: [PagePlaceholder],
  templateUrl: './admin-manage-orders-rentals.html',
  styleUrl: './admin-manage-orders-rentals.css',
})
export class AdminManageOrdersRentals {
  protected readonly assignment: PageAssignment = {
    number: '57',
    title: 'Manage Orders & Rentals',
    owner: 'P7 — Ruaa',
    area: 'Admin Dashboard',
    briefSection: 'Admin Dashboard (brief pages 51–59)',
    intendedUser: 'Admin',
    route: '/admin/orders-rentals',
    responsibilities: [
      'Monitor purchase transactions (Ahmad\'s orders) platform-wide.',
      'Monitor rental transactions (Ghaith\'s rentals) platform-wide.',
    ],
    ownResources: 'None of your own — reads orders and rentals',
    sharedResources: 'orders (Ahmad), rentals (Ghaith), companies (Amani), users (Abdallah)',
    relatedPages: 'Manage Orders (Ahmad), Manage Rentals (Ghaith)',
    tasks: 'RUA-08',
    taskFile: 'tasks/ruaa.md',
  };
}
