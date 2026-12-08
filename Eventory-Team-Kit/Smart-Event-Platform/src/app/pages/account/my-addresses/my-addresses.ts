import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 39 — My Addresses. Owner: P6 — Amani. Task(s): AMA-06 in tasks/amani.md.
// TODO(P6 Amani): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-my-addresses',
  imports: [PagePlaceholder],
  templateUrl: './my-addresses.html',
  styleUrl: './my-addresses.css',
})
export class MyAddresses {
  protected readonly assignment: PageAssignment = {
    number: '39',
    title: 'My Addresses',
    owner: 'P6 — Amani',
    area: 'Profiles & Companies',
    briefSection: 'Customer Account (brief pages 36–40)',
    intendedUser: 'Customer (signed in)',
    route: '/account/addresses',
    responsibilities: [
      'Add, edit and delete delivery addresses and event locations.',
      'Store them in the users profile addresses field (Abdallah\'s resource; nested shape is a team decision).',
      'Validate required address fields.',
      'These addresses are used by Checkout (Ahmad) and Rental Checkout (Ghaith).',
    ],
    ownResources: 'None of your own — uses users.addresses (Auth API — Abdallah)',
    sharedResources: 'users (Abdallah)',
    relatedPages: 'My Profile (Amani), Checkout (Ahmad), Rental Checkout (Ghaith)',
    tasks: 'AMA-06',
    taskFile: 'tasks/amani.md',
  };
}
