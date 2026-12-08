import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 10 — Advanced Search. Owner: P4 — Saif. Task(s): SAI-08 in tasks/saif.md.
// TODO(P4 Saif): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-advanced-search',
  imports: [PagePlaceholder],
  templateUrl: './advanced-search.html',
  styleUrl: './advanced-search.css',
})
export class AdvancedSearch {
  protected readonly assignment: PageAssignment = {
    number: '10',
    title: 'Advanced Search',
    owner: 'P4 — Saif',
    area: 'Products & Public Pages',
    briefSection: 'Equipment Marketplace (brief pages 6–10)',
    intendedUser: 'Visitor / Customer',
    route: '/search',
    responsibilities: [
      'Search products, services and companies from one page.',
      'Apply multiple filters and sort results by price, rating and popularity.',
      'Link every result to its details page.',
    ],
    ownResources: 'products, reviews (Products API — Saif)',
    sharedResources: 'services, venues, catering, packages (Lujain), companies (Amani), categories (Ruaa)',
    relatedPages: 'Home Page search (Saif), Products Listing (Saif), Services Listing (Lujain)',
    tasks: 'SAI-08',
    taskFile: 'tasks/saif.md',
  };
}
