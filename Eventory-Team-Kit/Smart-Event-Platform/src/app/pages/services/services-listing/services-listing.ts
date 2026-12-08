import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 16 — Services Listing. Owner: P5 — Lujain. Task(s): LUJ-03 in tasks/lujain.md.
// TODO(P5 Lujain): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-services-listing',
  imports: [PagePlaceholder],
  templateUrl: './services-listing.html',
  styleUrl: './services-listing.css',
})
export class ServicesListing {
  protected readonly assignment: PageAssignment = {
    number: '16',
    title: 'Services Listing',
    owner: 'P5 — Lujain',
    area: 'Services, Venues & Catering',
    briefSection: 'Services Marketplace (brief pages 16–19)',
    intendedUser: 'Visitor / Customer',
    route: '/services',
    responsibilities: [
      'Browse service categories: event planning, decoration and design, photography, sound and lighting, delivery and setup, and more.',
      'Show provider offers with price and rating; link each to Service Details (page 17).',
      'Search and filter the list (for example by category, location and price).',
    ],
    ownResources: 'services, packages (Services API — Lujain)',
    sharedResources: 'companies (Amani), categories (Ruaa), reviews, wishlists (Saif)',
    relatedPages: 'Service Details (Lujain), Venues Listing (Lujain), Catering Listing (Lujain)',
    tasks: 'LUJ-03',
    taskFile: 'tasks/lujain.md',
  };
}
