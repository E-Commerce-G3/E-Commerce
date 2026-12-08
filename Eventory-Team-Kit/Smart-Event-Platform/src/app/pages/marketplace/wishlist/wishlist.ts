import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 09 — Wishlist. Owner: P4 — Saif. Task(s): SAI-07 in tasks/saif.md.
// TODO(P4 Saif): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-wishlist',
  imports: [PagePlaceholder],
  templateUrl: './wishlist.html',
  styleUrl: './wishlist.css',
})
export class Wishlist {
  protected readonly assignment: PageAssignment = {
    number: '09',
    title: 'Wishlist',
    owner: 'P4 — Saif',
    area: 'Products & Public Pages',
    briefSection: 'Equipment Marketplace (brief pages 6–10)',
    intendedUser: 'Customer (signed in)',
    route: '/wishlist',
    responsibilities: [
      'Show the customer\'s saved products and services.',
      'Add and remove items; itemType tells products and services apart.',
      'Link each saved item to its details page.',
    ],
    ownResources: 'wishlists (Engagement API — Saif)',
    sharedResources: 'products (Saif), services, venues, catering (Lujain), users (Abdallah)',
    relatedPages: 'Product Details (Saif), Service Details (Lujain)',
    tasks: 'SAI-07',
    taskFile: 'tasks/saif.md',
  };
}
