import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 53 — Manage Companies. Owner: P7 — Ruaa. Task(s): RUA-05 in tasks/ruaa.md.
// TODO(P7 Ruaa): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-admin-manage-companies',
  imports: [PagePlaceholder],
  templateUrl: './admin-manage-companies.html',
  styleUrl: './admin-manage-companies.css',
})
export class AdminManageCompanies {
  protected readonly assignment: PageAssignment = {
    number: '53',
    title: 'Manage Companies',
    owner: 'P7 — Ruaa',
    area: 'Admin Dashboard',
    briefSection: 'Admin Dashboard (brief pages 51–59)',
    intendedUser: 'Admin',
    route: '/admin/companies',
    responsibilities: [
      'Review company and service provider accounts.',
      'Approve (pending → active) or suspend accounts through RTDB users/{uid}/status — not in MockAPI.',
      'Manage companies records (Amani\'s resource); companies.status only controls listing visibility.',
    ],
    ownResources: 'None of your own — companies (Amani) and Firebase RTDB',
    sharedResources: 'companies (Amani), users and Firebase account status (Abdallah)',
    relatedPages: 'Register (Abdallah), Companies Listing (Amani)',
    tasks: 'RUA-05',
    taskFile: 'tasks/ruaa.md',
  };
}
