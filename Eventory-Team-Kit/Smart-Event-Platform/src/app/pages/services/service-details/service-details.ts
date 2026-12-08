import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 17 — Service Details. Owner: P5 — Lujain. Task(s): LUJ-04 in tasks/lujain.md.
// TODO(P5 Lujain): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-service-details',
  imports: [PagePlaceholder],
  templateUrl: './service-details.html',
  styleUrl: './service-details.css',
})
export class ServiceDetails {
  protected readonly assignment: PageAssignment = {
    number: '17',
    title: 'Service Details',
    owner: 'P5 — Lujain',
    area: 'Services, Venues & Catering',
    briefSection: 'Services Marketplace (brief pages 16–19)',
    intendedUser: 'Visitor / Customer',
    route: '/services/:id',
    responsibilities: [
      'Service name, provider, description, photos and price.',
      'Packages, service scope, covered locations and available dates.',
      'Reviews (Saif\'s reviews resource) and an add-to-wishlist action.',
      'Book button linking to Service Booking (page 18, Abdallah).',
    ],
    ownResources: 'services, packages (Services API — Lujain)',
    sharedResources: 'companies (Amani), reviews, wishlists (Saif), bookings (Abdallah)',
    relatedPages: 'Service Booking (Abdallah), Company Profile (Amani)',
    tasks: 'LUJ-04',
    taskFile: 'tasks/lujain.md',
  };
}
