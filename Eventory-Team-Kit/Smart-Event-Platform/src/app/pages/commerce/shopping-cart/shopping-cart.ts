import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 30 — Shopping Cart. Owner: P1 — Ahmad. Task(s): AHM-02 in tasks/ahmad.md.
// TODO(P1 Ahmad): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-shopping-cart',
  imports: [PagePlaceholder],
  templateUrl: './shopping-cart.html',
  styleUrl: './shopping-cart.css',
})
export class ShoppingCart {
  protected readonly assignment: PageAssignment = {
    number: '30',
    title: 'Shopping Cart',
    owner: 'P1 — Ahmad',
    area: 'Purchase, Cart & Inventory',
    briefSection: 'E-Commerce (brief pages 30–35)',
    intendedUser: 'Customer (signed in)',
    route: '/cart',
    responsibilities: [
      'Show cart items with product, quantity, price and line totals.',
      'Edit quantities (validate against available stock) and remove items.',
      'Show rental dates and duration for rental items (carts.type and rentalDates).',
      'Calculate the total and continue to Checkout (page 31).',
    ],
    ownResources: 'carts (Commerce API — Ahmad)',
    sharedResources: 'products (Saif), rentals (Ghaith), users (Abdallah)',
    relatedPages: 'Product Details (Saif), Checkout (Ahmad), Rental Checkout (Ghaith)',
    tasks: 'AHM-02',
    taskFile: 'tasks/ahmad.md',
  };
}
