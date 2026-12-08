import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 47 — Availability Calendar. Owner: P2 — Ghaith. Task(s): GHA-09 in tasks/ghaith.md.
// TODO(P2 Ghaith): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-company-availability-calendar',
  imports: [PagePlaceholder],
  templateUrl: './company-availability-calendar.html',
  styleUrl: './company-availability-calendar.css',
})
export class CompanyAvailabilityCalendar {
  protected readonly assignment: PageAssignment = {
    number: '47',
    title: 'Availability Calendar',
    owner: 'P2 — Ghaith',
    area: 'Rental Management',
    briefSection: 'Company / Seller Dashboard (brief pages 41–50)',
    intendedUser: 'Company / Service provider',
    route: '/company/availability',
    responsibilities: [
      'Show booked and available dates for the company\'s equipment, services and venues.',
      'Combine your rentals with Abdallah\'s bookings.',
      'Read the equipment, service and venue catalog from Saif and Lujain.',
    ],
    ownResources: 'rentals (Rental API — Ghaith)',
    sharedResources: 'products (Saif), bookings (Abdallah), services, venues, catering (Lujain)',
    relatedPages: 'Manage Rentals (Ghaith), Manage Bookings (Abdallah)',
    tasks: 'GHA-09',
    taskFile: 'tasks/ghaith.md',
  };
}
