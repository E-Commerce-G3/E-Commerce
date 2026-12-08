import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 04 — Companies Listing. Owner: P6 — Amani. Task(s): AMA-03 in tasks/amani.md.
// TODO(P6 Amani): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-companies-listing',
  imports: [PagePlaceholder],
  templateUrl: './companies-listing.html',
  styleUrl: './companies-listing.css',
})
export class CompaniesListing {
  protected readonly assignment: PageAssignment = {
    number: '04',
    title: 'Companies Listing',
    owner: 'P6 — Amani',
    area: 'Profiles & Companies',
    briefSection: 'Public Pages (brief pages 1–5)',
    intendedUser: 'Visitor / Customer',
    route: '/companies',
    responsibilities: [
      'List companies and service providers: name, logo, cover image, description, business type and location.',
      'Show each company\'s number of products and services and its rating.',
      'Respect listing visibility: companies.status is visible or hidden (it is not account approval).',
      'Link each company to its Company Profile (page 05).',
    ],
    ownResources: 'companies (Companies API — Amani)',
    sharedResources: 'products, reviews (Saif), services, venues, catering, packages (Lujain)',
    relatedPages: 'Company Profile (Amani), Home Page (Saif)',
    tasks: 'AMA-03',
    taskFile: 'tasks/amani.md',
  };
}
