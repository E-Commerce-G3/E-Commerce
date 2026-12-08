import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 11 — Rental Details. Owner: P2 — Ghaith. Task(s): GHA-03 in tasks/ghaith.md.
// TODO(P2 Ghaith): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-rental-details',
  imports: [PagePlaceholder],
  templateUrl: './rental-details.html',
  styleUrl: './rental-details.css',
})
export class RentalDetails {
  protected readonly assignment: PageAssignment = {
    number: '11',
    title: 'Rental Details',
    owner: 'P2 — Ghaith',
    area: 'Rental Management',
    briefSection: 'Rental Management (brief pages 11–15)',
    intendedUser: 'Customer (signed in)',
    route: '/rentals/details/:productId',
    responsibilities: [
      'Select rental start/end dates and quantity.',
      'Validate equipment availability during the requested dates (no overlapping rentals beyond the available quantity).',
      'Calculate duration, rental cost (e.g. 10 × 2 JOD × 3 days = 60 JOD), delivery fees and security deposit.',
      'Display rental terms and prepare the rental checkout flow.',
    ],
    ownResources: 'rentals (Rental API — Ghaith)',
    sharedResources: 'products (Saif), orders (Ahmad), users (Abdallah)',
    relatedPages: 'Product Details (Saif), Rental Checkout (Ghaith)',
    tasks: 'GHA-03',
    taskFile: 'tasks/ghaith.md',
  };
}
