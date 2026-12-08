import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 23 — Catering Listing. Owner: P5 — Lujain. Task(s): LUJ-07 in tasks/lujain.md.
// TODO(P5 Lujain): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-catering-listing',
  imports: [PagePlaceholder],
  templateUrl: './catering-listing.html',
  styleUrl: './catering-listing.css',
})
export class CateringListing {
  protected readonly assignment: PageAssignment = {
    number: '23',
    title: 'Catering Listing',
    owner: 'P5 — Lujain',
    area: 'Services, Venues & Catering',
    briefSection: 'Catering (brief pages 23–25)',
    intendedUser: 'Visitor / Customer',
    route: '/catering',
    responsibilities: [
      'Browse buffet, meal, dessert, beverage, coffee/hospitality and conference/event catering providers.',
      'Show price per person and minimum order for each provider.',
      'Search and filter; link each item to Catering Details (page 24).',
    ],
    ownResources: 'venues, catering (Venues & Catering API — Lujain)',
    sharedResources: 'companies (Amani), categories (Ruaa), reviews, wishlists (Saif)',
    relatedPages: 'Catering Details (Lujain)',
    tasks: 'LUJ-07',
    taskFile: 'tasks/lujain.md',
  };
}
