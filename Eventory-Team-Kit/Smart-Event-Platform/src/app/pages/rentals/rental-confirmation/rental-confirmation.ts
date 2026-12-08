import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 13 — Rental Confirmation. Owner: P2 — Ghaith. Task(s): GHA-05 in tasks/ghaith.md.
// TODO(P2 Ghaith): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-rental-confirmation',
  imports: [PagePlaceholder],
  templateUrl: './rental-confirmation.html',
  styleUrl: './rental-confirmation.css',
})
export class RentalConfirmation {
  protected readonly assignment: PageAssignment = {
    number: '13',
    title: 'Rental Confirmation',
    owner: 'P2 — Ghaith',
    area: 'Rental Management',
    briefSection: 'Rental Management (brief pages 11–15)',
    intendedUser: 'Customer (signed in)',
    route: '/rentals/confirmation/:id',
    responsibilities: [
      'Load the rental by its MockAPI id from the route.',
      'Show the rental order number, company, equipment, rental period, cost and status.',
      'Link to My Rentals (page 14).',
    ],
    ownResources: 'rentals (Rental API — Ghaith)',
    sharedResources: 'products (Saif), companies (Amani)',
    relatedPages: 'Rental Checkout (Ghaith), My Rentals (Ghaith)',
    tasks: 'GHA-05',
    taskFile: 'tasks/ghaith.md',
  };
}
