import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 21 — Venue Details. Owner: P5 — Lujain. Task(s): LUJ-06 in tasks/lujain.md.
// TODO(P5 Lujain): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-venue-details',
  imports: [PagePlaceholder],
  templateUrl: './venue-details.html',
  styleUrl: './venue-details.css',
})
export class VenueDetails {
  protected readonly assignment: PageAssignment = {
    number: '21',
    title: 'Venue Details',
    owner: 'P5 — Lujain',
    area: 'Services, Venues & Catering',
    briefSection: 'Venues Marketplace (brief pages 20–22)',
    intendedUser: 'Visitor / Customer',
    route: '/venues/:id',
    responsibilities: [
      'Venue photos, description, location, capacity and prices.',
      'Included services and equipment, amenities, available dates and booking terms.',
      'Reviews (Saif\'s reviews resource).',
      'Book button linking to Venue Booking (page 22, Abdallah).',
    ],
    ownResources: 'venues, catering (Venues & Catering API — Lujain)',
    sharedResources: 'companies (Amani), reviews, wishlists (Saif), bookings (Abdallah)',
    relatedPages: 'Venue Booking (Abdallah), Company Profile (Amani)',
    tasks: 'LUJ-06',
    taskFile: 'tasks/lujain.md',
  };
}
