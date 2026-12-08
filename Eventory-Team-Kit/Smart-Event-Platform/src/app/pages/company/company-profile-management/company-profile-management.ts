import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 50 — Company Profile Management. Owner: P6 — Amani. Task(s): AMA-02 in tasks/amani.md.
// TODO(P6 Amani): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-company-profile-management',
  imports: [PagePlaceholder],
  templateUrl: './company-profile-management.html',
  styleUrl: './company-profile-management.css',
})
export class CompanyProfileManagement {
  protected readonly assignment: PageAssignment = {
    number: '50',
    title: 'Company Profile Management',
    owner: 'P6 — Amani',
    area: 'Profiles & Companies',
    briefSection: 'Company / Seller Dashboard (brief pages 41–50)',
    intendedUser: 'Company / Service provider',
    route: '/company/profile',
    responsibilities: [
      'Edit company name, logo, description, contact details and location.',
      'Manage the gallery of previous work.',
      'Validate email and phone fields.',
      'companies.status controls listing visibility only, not account approval.',
    ],
    ownResources: 'companies (Companies API — Amani)',
    sharedResources: 'users (Abdallah)',
    relatedPages: 'Company Profile (Amani), Manage Companies (Ruaa)',
    tasks: 'AMA-02',
    taskFile: 'tasks/amani.md',
  };
}
