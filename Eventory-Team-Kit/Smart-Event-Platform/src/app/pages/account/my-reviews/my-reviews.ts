import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 40 — My Reviews. Owner: P6 — Amani. Task(s): AMA-07 in tasks/amani.md.
// TODO(P6 Amani): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-my-reviews',
  imports: [PagePlaceholder],
  templateUrl: './my-reviews.html',
  styleUrl: './my-reviews.css',
})
export class MyReviews {
  protected readonly assignment: PageAssignment = {
    number: '40',
    title: 'My Reviews',
    owner: 'P6 — Amani',
    area: 'Profiles & Companies',
    briefSection: 'Customer Account (brief pages 36–40)',
    intendedUser: 'Customer (signed in)',
    route: '/account/reviews',
    responsibilities: [
      'List the user\'s reviews of products, companies and services (filter reviews by customerId).',
      'Edit or delete the user\'s own reviews.',
      'Link each review to the reviewed item.',
    ],
    ownResources: 'companies (Companies API — Amani)',
    sharedResources: 'reviews, products (Saif), services, venues, catering (Lujain)',
    relatedPages: 'My Profile (Amani), Product Details (Saif)',
    tasks: 'AMA-07',
    taskFile: 'tasks/amani.md',
  };
}
