import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 24 — Catering Details. Owner: P5 — Lujain. Task(s): LUJ-08 in tasks/lujain.md.
// TODO(P5 Lujain): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-catering-details',
  imports: [PagePlaceholder],
  templateUrl: './catering-details.html',
  styleUrl: './catering-details.css',
})
export class CateringDetails {
  protected readonly assignment: PageAssignment = {
    number: '24',
    title: 'Catering Details',
    owner: 'P5 — Lujain',
    area: 'Services, Venues & Catering',
    briefSection: 'Catering (brief pages 23–25)',
    intendedUser: 'Visitor / Customer',
    route: '/catering/:id',
    responsibilities: [
      'Company name, menu, photos, prices and price per person.',
      'Minimum order, guest count, packages and available dates.',
      'Reviews (Saif\'s reviews resource).',
      'Book button linking to Catering Booking (page 25, Abdallah).',
    ],
    ownResources: 'venues, catering (Venues & Catering API — Lujain); packages (Services API — Lujain)',
    sharedResources: 'companies (Amani), reviews, wishlists (Saif), bookings (Abdallah)',
    relatedPages: 'Catering Booking (Abdallah), Company Profile (Amani)',
    tasks: 'LUJ-08',
    taskFile: 'tasks/lujain.md',
  };
}
