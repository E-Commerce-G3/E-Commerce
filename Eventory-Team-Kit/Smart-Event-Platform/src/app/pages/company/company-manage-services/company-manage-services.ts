import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 45 — Manage Services. Owner: P5 — Lujain. Task(s): LUJ-02 in tasks/lujain.md.
// TODO(P5 Lujain): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-company-manage-services',
  imports: [PagePlaceholder],
  templateUrl: './company-manage-services.html',
  styleUrl: './company-manage-services.css',
})
export class CompanyManageServices {
  protected readonly assignment: PageAssignment = {
    number: '45',
    title: 'Manage Services',
    owner: 'P5 — Lujain',
    area: 'Services, Venues & Catering',
    briefSection: 'Company / Seller Dashboard (brief pages 41–50)',
    intendedUser: 'Company / Service provider',
    route: '/company/services',
    responsibilities: [
      'Add and edit the provider\'s services, venues, catering offers and packages.',
      'Set prices, packages, images and available dates.',
      'Validate prices, capacities and dates.',
    ],
    ownResources: 'services, packages (Services API — Lujain); venues, catering (Venues & Catering API — Lujain)',
    sharedResources: 'companies (Amani), categories (Ruaa)',
    relatedPages: 'Manage Bookings (Abdallah), Availability Calendar (Ghaith)',
    tasks: 'LUJ-02',
    taskFile: 'tasks/lujain.md',
  };
}
