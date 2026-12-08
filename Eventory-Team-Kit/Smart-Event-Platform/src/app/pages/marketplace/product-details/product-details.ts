import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 07 — Product Details. Owner: P4 — Saif. Task(s): SAI-04, SAI-05 in tasks/saif.md.
// TODO(P4 Saif): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-product-details',
  imports: [PagePlaceholder],
  templateUrl: './product-details.html',
  styleUrl: './product-details.css',
})
export class ProductDetails {
  protected readonly assignment: PageAssignment = {
    number: '07',
    title: 'Product Details',
    owner: 'P4 — Saif',
    area: 'Products & Public Pages',
    briefSection: 'Equipment Marketplace (brief pages 6–10)',
    intendedUser: 'Visitor / Customer',
    route: '/products/:id',
    responsibilities: [
      'Multiple photos, name, description, company, condition and specifications.',
      'Sale price, daily / weekly rental prices, quantity, rental terms and availability.',
      'Buy path: add to Ahmad\'s cart. Rent path: open Ghaith\'s Rental Details (page 11) to pick dates and quantity.',
      'Ratings and written reviews; comments, replies (parentCommentId) and reactions.',
      'Similar products.',
    ],
    ownResources: 'products, reviews (Products API — Saif); comments (Engagement API — Saif)',
    sharedResources: 'carts (Ahmad), rentals (Ghaith), companies (Amani), users (Abdallah), categories (Ruaa)',
    relatedPages: 'Rental Details (Ghaith), Shopping Cart (Ahmad), Compare Products (Saif)',
    tasks: 'SAI-04, SAI-05',
    taskFile: 'tasks/saif.md',
  };
}
