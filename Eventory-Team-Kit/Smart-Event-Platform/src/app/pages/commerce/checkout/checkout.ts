import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 31 — Checkout. Owner: P1 — Ahmad. Task(s): AHM-03 in tasks/ahmad.md.
// TODO(P1 Ahmad): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-checkout',
  imports: [PagePlaceholder],
  templateUrl: './checkout.html',
  styleUrl: './checkout.css',
})
export class Checkout {
  protected readonly assignment: PageAssignment = {
    number: '31',
    title: 'Checkout',
    owner: 'P1 — Ahmad',
    area: 'Purchase, Cart & Inventory',
    briefSection: 'E-Commerce (brief pages 30–35)',
    intendedUser: 'Customer (signed in)',
    route: '/checkout',
    responsibilities: [
      'Order summary with products, quantities and prices.',
      'Customer details and delivery address (from the user profile managed on My Addresses).',
      'Final costs, including delivery fees.',
      'Validate the address, email and quantities, then continue to Payment (page 32).',
    ],
    ownResources: 'carts, orders (Commerce API — Ahmad)',
    sharedResources: 'users (Abdallah), products (Saif), companies (Amani)',
    relatedPages: 'Shopping Cart (Ahmad), Payment (Ahmad), My Addresses (Amani)',
    tasks: 'AHM-03',
    taskFile: 'tasks/ahmad.md',
  };
}
