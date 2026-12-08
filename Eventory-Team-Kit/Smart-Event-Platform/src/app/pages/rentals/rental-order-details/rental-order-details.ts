import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 15 — Rental Order Details. Owner: P2 — Ghaith. Task(s): GHA-07 in tasks/ghaith.md.
// TODO(P2 Ghaith): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-rental-order-details',
  imports: [PagePlaceholder],
  templateUrl: './rental-order-details.html',
  styleUrl: './rental-order-details.css',
})
export class RentalOrderDetails {
  protected readonly assignment: PageAssignment = {
    number: '15',
    title: 'Rental Order Details',
    owner: 'P2 — Ghaith',
    area: 'Rental Management',
    briefSection: 'Rental Management (brief pages 11–15)',
    intendedUser: 'Customer (signed in)',
    route: '/account/rentals/:id',
    responsibilities: [
      'Company details and rented equipment.',
      'Rental period, payment, delivery and return information.',
      'Current status using the agreed rental status values.',
    ],
    ownResources: 'rentals (Rental API — Ghaith)',
    sharedResources: 'products (Saif), companies (Amani)',
    relatedPages: 'My Rentals (Ghaith), Manage Rentals (Ghaith)',
    tasks: 'GHA-07',
    taskFile: 'tasks/ghaith.md',
  };
}
