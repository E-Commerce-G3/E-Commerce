import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 08 — Compare Products. Owner: P4 — Saif. Task(s): SAI-06 in tasks/saif.md.
// TODO(P4 Saif): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-compare-products',
  imports: [PagePlaceholder],
  templateUrl: './compare-products.html',
  styleUrl: './compare-products.css',
})
export class CompareProducts {
  protected readonly assignment: PageAssignment = {
    number: '08',
    title: 'Compare Products',
    owner: 'P4 — Saif',
    area: 'Products & Public Pages',
    briefSection: 'Equipment Marketplace (brief pages 6–10)',
    intendedUser: 'Visitor / Customer',
    route: '/products/compare',
    responsibilities: [
      'Let the customer pick products from different companies to compare.',
      'Compare price, specifications, size, rating, rental price and availability side by side.',
      'Link each compared product to its details page.',
    ],
    ownResources: 'products, reviews (Products API — Saif)',
    sharedResources: 'companies (Amani)',
    relatedPages: 'Products Listing (Saif), Product Details (Saif)',
    tasks: 'SAI-06',
    taskFile: 'tasks/saif.md',
  };
}
