import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 20 — Venues Listing. Owner: P5 — Lujain. Task(s): LUJ-05 in tasks/lujain.md.
// TODO(P5 Lujain): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-venues-listing',
  imports: [PagePlaceholder],
  templateUrl: './venues-listing.html',
  styleUrl: './venues-listing.css',
})
export class VenuesListing {
  protected readonly assignment: PageAssignment = {
    number: '20',
    title: 'Venues Listing',
    owner: 'P5 — Lujain',
    area: 'Services, Venues & Catering',
    briefSection: 'Venues Marketplace (brief pages 20–22)',
    intendedUser: 'Visitor / Customer',
    route: '/venues',
    responsibilities: [
      'Browse venues: wedding and event halls, conference rooms, exhibition halls, hotels, gardens and outdoor spaces.',
      'Filters by location, price, capacity, event type, amenities and available dates.',
      'Link each venue to Venue Details (page 21).',
    ],
    ownResources: 'venues, catering (Venues & Catering API — Lujain)',
    sharedResources: 'companies (Amani), categories (Ruaa), reviews, wishlists (Saif)',
    relatedPages: 'Venue Details (Lujain), Advanced Search (Saif)',
    tasks: 'LUJ-05',
    taskFile: 'tasks/lujain.md',
  };
}
