import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 54 — Manage Products. Owner: P7 — Ruaa. Task(s): RUA-06 in tasks/ruaa.md.
// TODO(P7 Ruaa): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-admin-manage-products',
  imports: [PagePlaceholder],
  templateUrl: './admin-manage-products.html',
  styleUrl: './admin-manage-products.css',
})
export class AdminManageProducts {
  protected readonly assignment: PageAssignment = {
    number: '54',
    title: 'Manage Products',
    owner: 'P7 — Ruaa',
    area: 'Admin Dashboard',
    briefSection: 'Admin Dashboard (brief pages 51–59)',
    intendedUser: 'Admin',
    route: '/admin/products',
    responsibilities: [
      'Review and manage products listed for sale and rent.',
      'Use Saif\'s products resource directly — no adminProducts copy.',
    ],
    ownResources: 'categories (Administration API — Ruaa)',
    sharedResources: 'products (Saif), companies (Amani)',
    relatedPages: 'Manage Products — Company (Saif), Manage Categories (Ruaa)',
    tasks: 'RUA-06',
    taskFile: 'tasks/ruaa.md',
  };
}
