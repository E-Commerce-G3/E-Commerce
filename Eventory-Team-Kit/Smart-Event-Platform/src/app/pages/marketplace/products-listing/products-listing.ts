import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 06 — Products Listing. Owner: P4 — Saif. Task(s): SAI-03 in tasks/saif.md.
// TODO(P4 Saif): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-products-listing',
  imports: [PagePlaceholder],
  templateUrl: './products-listing.html',
  styleUrl: './products-listing.css',
})
export class ProductsListing {
  protected readonly assignment: PageAssignment = {
    number: '06',
    title: 'Products Listing',
    owner: 'P4 — Saif',
    area: 'Products & Public Pages',
    briefSection: 'Equipment Marketplace (brief pages 6–10)',
    intendedUser: 'Visitor / Customer',
    route: '/products',
    responsibilities: [
      'Product grid with photos, name, owning company, prices, offer type (sale / rent / both), rating and availability.',
      'Filters by category, price, location, company, sale or rent, rating and date.',
      'Link each product to Product Details (page 07).',
      'Grid follows the design system: 3 columns on desktop, 2 on tablet, 1 on mobile.',
    ],
    ownResources: 'products, reviews (Products API — Saif)',
    sharedResources: 'categories (Ruaa), companies (Amani)',
    relatedPages: 'Product Details (Saif), Compare Products (Saif), Advanced Search (Saif)',
    tasks: 'SAI-03',
    taskFile: 'tasks/saif.md',
  };
}
