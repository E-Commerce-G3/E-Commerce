import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 03 — Contact Us. Owner: P4 — Saif. Task(s): SAI-11 in tasks/saif.md.
// TODO(P4 Saif): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-contact',
  imports: [PagePlaceholder],
  templateUrl: './contact.html',
  styleUrl: './contact.css',
})
export class Contact {
  protected readonly assignment: PageAssignment = {
    number: '03',
    title: 'Contact Us',
    owner: 'P4 — Saif',
    area: 'Products & Public Pages',
    briefSection: 'Public Pages (brief pages 1–5)',
    intendedUser: 'Visitor / Customer',
    route: '/contact',
    responsibilities: [
      'Contact form with name, email, subject and message.',
      'Validate required fields and the email format, using the design-system error state.',
      'Save each submission to the shared contactMessages resource (name, email, subject, message, date).',
      'Show contact details and Frequently Asked Questions (FAQs).',
    ],
    ownResources: 'None of your own — this page writes to contactMessages (Administration API — Ruaa)',
    sharedResources: 'contactMessages (Ruaa)',
    relatedPages: 'About Us (Saif), Home Page (Saif)',
    tasks: 'SAI-11',
    taskFile: 'tasks/saif.md',
  };
}
