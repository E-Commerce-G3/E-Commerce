import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 12 — Rental Checkout. Owner: P2 — Ghaith. Task(s): GHA-04 in tasks/ghaith.md.
// TODO(P2 Ghaith): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-rental-checkout',
  imports: [PagePlaceholder],
  templateUrl: './rental-checkout.html',
  styleUrl: './rental-checkout.css',
})
export class RentalCheckout {
  protected readonly assignment: PageAssignment = {
    number: '12',
    title: 'Rental Checkout',
    owner: 'P2 — Ghaith',
    area: 'Rental Management',
    briefSection: 'Rental Management (brief pages 11–15)',
    intendedUser: 'Customer (signed in)',
    route: '/rentals/checkout',
    responsibilities: [
      'Review equipment, quantities, rental duration, prices, extra fees and total cost.',
      'Show customer details and the delivery address (addresses come from the user profile managed on My Addresses).',
      'Re-validate dates, quantities and availability before confirming.',
      'Confirm the rental: create the rentals record with the agreed initial status, then open Rental Confirmation.',
    ],
    ownResources: 'rentals (Rental API — Ghaith)',
    sharedResources: 'products (Saif), users (Abdallah), companies (Amani)',
    relatedPages: 'Rental Details (Ghaith), Rental Confirmation (Ghaith), Payment (Ahmad)',
    tasks: 'GHA-04',
    taskFile: 'tasks/ghaith.md',
  };
}
