import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 05 — Company Profile. Owner: P6 — Amani. Task(s): AMA-04 in tasks/amani.md.
// TODO(P6 Amani): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-company-profile',
  imports: [PagePlaceholder],
  templateUrl: './company-profile.html',
  styleUrl: './company-profile.css',
})
export class CompanyProfile {
  protected readonly assignment: PageAssignment = {
    number: '05',
    title: 'Company Profile',
    owner: 'P6 — Amani',
    area: 'Profiles & Companies',
    briefSection: 'Public Pages (brief pages 1–5)',
    intendedUser: 'Visitor / Customer',
    route: '/companies/:id',
    responsibilities: [
      'Company details, contact information and location.',
      'Products for sale and equipment for rent (Saif\'s products filtered by companyId).',
      'Services, packages, venues and catering offered by the company (Lujain\'s data).',
      'Past work: portfolio and gallery.',
      'Customer reviews of the company.',
    ],
    ownResources: 'companies (Companies API — Amani)',
    sharedResources: 'products, reviews (Saif), services, packages, venues, catering (Lujain)',
    relatedPages: 'Companies Listing (Amani), Product Details (Saif), Service Details (Lujain)',
    tasks: 'AMA-04',
    taskFile: 'tasks/amani.md',
  };
}
