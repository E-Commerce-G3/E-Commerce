import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 02 — About Us. Owner: P4 — Saif. Task(s): SAI-10 in tasks/saif.md.
// TODO(P4 Saif): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-about',
  imports: [PagePlaceholder],
  templateUrl: './about.html',
  styleUrl: './about.css',
})
export class About {
  protected readonly assignment: PageAssignment = {
    number: '02',
    title: 'About Us',
    owner: 'P4 — Saif',
    area: 'Products & Public Pages',
    briefSection: 'Public Pages (brief pages 1–5)',
    intendedUser: 'Visitor / Customer',
    route: '/about',
    responsibilities: [
      'Explain the platform\'s purpose and goals.',
      'Describe the user types: customers, equipment-owning companies, service providers and the admin.',
      'Explain the products and services offered and how buying, renting and booking work.',
      'The brief mentions the role of AI; AI is out of scope for now, so leave that content out.',
    ],
    ownResources: 'None — static content',
    sharedResources: 'None',
    relatedPages: 'Home Page (Saif), Contact Us (Saif)',
    tasks: 'SAI-10',
    taskFile: 'tasks/saif.md',
  };
}
