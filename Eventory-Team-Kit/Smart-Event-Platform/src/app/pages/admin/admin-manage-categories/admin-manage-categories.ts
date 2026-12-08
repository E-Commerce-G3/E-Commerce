import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 56 — Manage Categories. Owner: P7 — Ruaa. Task(s): RUA-02 in tasks/ruaa.md.
// TODO(P7 Ruaa): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-admin-manage-categories',
  imports: [PagePlaceholder],
  templateUrl: './admin-manage-categories.html',
  styleUrl: './admin-manage-categories.css',
})
export class AdminManageCategories {
  protected readonly assignment: PageAssignment = {
    number: '56',
    title: 'Manage Categories',
    owner: 'P7 — Ruaa',
    area: 'Admin Dashboard',
    briefSection: 'Admin Dashboard (brief pages 51–59)',
    intendedUser: 'Admin',
    route: '/admin/categories',
    responsibilities: [
      'Add, edit and delete product and service categories (name, type, image, description).',
      'Validate required fields.',
      'These categories are used by Saif\'s and Lujain\'s pages.',
    ],
    ownResources: 'categories (Administration API — Ruaa)',
    sharedResources: 'None',
    relatedPages: 'Products Listing (Saif), Services Listing (Lujain)',
    tasks: 'RUA-02',
    taskFile: 'tasks/ruaa.md',
  };
}
