import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 42 — Manage Products. Owner: P4 — Saif. Task(s): SAI-02 in tasks/saif.md.
// TODO(P4 Saif): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-company-manage-products',
  imports: [PagePlaceholder],
  templateUrl: './company-manage-products.html',
  styleUrl: './company-manage-products.css',
})
export class CompanyManageProducts {
  protected readonly assignment: PageAssignment = {
    number: '42',
    title: 'Manage Products',
    owner: 'P4 — Saif',
    area: 'Products & Public Pages',
    briefSection: 'Company / Seller Dashboard (brief pages 41–50)',
    intendedUser: 'Company / Service provider',
    route: '/company/products',
    responsibilities: [
      'Add, edit and delete the company\'s products.',
      'Update prices (sale, daily and weekly rental), quantities, photos, specifications, condition and rental terms.',
      'Set the offer type: sale, rent or both.',
      'Validate prices and quantities.',
    ],
    ownResources: 'products (Products API — Saif)',
    sharedResources: 'categories (Ruaa), companies (Amani)',
    relatedPages: 'Inventory Management (Ahmad), Manage Products — Admin (Ruaa)',
    tasks: 'SAI-02',
    taskFile: 'tasks/saif.md',
  };
}
