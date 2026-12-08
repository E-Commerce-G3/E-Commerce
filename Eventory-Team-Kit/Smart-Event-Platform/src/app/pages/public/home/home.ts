import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 01 — Home Page. Owner: P4 — Saif. Task(s): SAI-09 in tasks/saif.md.
// TODO(P4 Saif): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-home',
  imports: [PagePlaceholder],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  protected readonly assignment: PageAssignment = {
    number: '01',
    title: 'Home Page',
    owner: 'P4 — Saif',
    area: 'Products & Public Pages',
    briefSection: 'Public Pages (brief pages 1–5)',
    intendedUser: 'Visitor / Customer',
    route: '/',
    responsibilities: [
      'Navbar with logo, section links, Login and Register buttons and global search (links to pages 36, 37 and 10).',
      'Platform overview and equipment categories (categories from Ruaa\'s Administration API).',
      'Products for sale and for rent, most requested products, offers and reviews.',
      'Highlights of venues, services, catering and packages (Lujain) and featured companies (Amani).',
      'Contact links. The brief\'s AI section is deferred — do not build it now.',
    ],
    ownResources: 'products, reviews (Products API — Saif)',
    sharedResources: 'categories (Ruaa), companies (Amani), services, venues, catering, packages (Lujain)',
    relatedPages: 'Products Listing (Saif), Advanced Search (Saif), Companies Listing (Amani), Login and Register (Abdallah)',
    tasks: 'SAI-09',
    taskFile: 'tasks/saif.md',
  };
}
