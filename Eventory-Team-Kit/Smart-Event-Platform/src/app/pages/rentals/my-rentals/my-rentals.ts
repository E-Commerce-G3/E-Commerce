import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 14 — My Rentals. Owner: P2 — Ghaith. Task(s): GHA-06 in tasks/ghaith.md.
// TODO(P2 Ghaith): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-my-rentals',
  imports: [PagePlaceholder],
  templateUrl: './my-rentals.html',
  styleUrl: './my-rentals.css',
})
export class MyRentals {
  protected readonly assignment: PageAssignment = {
    number: '14',
    title: 'My Rentals',
    owner: 'P2 — Ghaith',
    area: 'Rental Management',
    briefSection: 'Rental Management (brief pages 11–15)',
    intendedUser: 'Customer (signed in)',
    route: '/account/rentals',
    responsibilities: [
      'List the signed-in customer\'s rentals (customerId = Firebase uid).',
      'Show pickup/delivery and return dates, rental status and return status.',
      'Show current rentals and past rental history.',
      'Link each rental to Rental Order Details (page 15).',
    ],
    ownResources: 'rentals (Rental API — Ghaith)',
    sharedResources: 'products (Saif), companies (Amani), users (Abdallah)',
    relatedPages: 'Rental Order Details (Ghaith), My Profile (Amani)',
    tasks: 'GHA-06',
    taskFile: 'tasks/ghaith.md',
  };
}
