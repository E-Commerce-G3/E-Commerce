import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 32 — Payment. Owner: P1 — Ahmad. Task(s): AHM-04 in tasks/ahmad.md.
// TODO(P1 Ahmad): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-payment',
  imports: [PagePlaceholder],
  templateUrl: './payment.html',
  styleUrl: './payment.css',
})
export class Payment {
  protected readonly assignment: PageAssignment = {
    number: '32',
    title: 'Payment',
    owner: 'P1 — Ahmad',
    area: 'Purchase, Cart & Inventory',
    briefSection: 'E-Commerce (brief pages 30–35)',
    intendedUser: 'Customer (signed in)',
    route: '/payment',
    responsibilities: [
      'Choose a payment method — mock only, no real payment gateway.',
      'Simulate the payment result.',
      'Never store real card numbers or payment details; orders.payment holds a mock summary only.',
      'Create the order with the agreed initial status and open Order Confirmation (page 33).',
    ],
    ownResources: 'orders, carts (Commerce API — Ahmad)',
    sharedResources: 'users (Abdallah)',
    relatedPages: 'Checkout (Ahmad), Order Confirmation (Ahmad)',
    tasks: 'AHM-04',
    taskFile: 'tasks/ahmad.md',
  };
}
