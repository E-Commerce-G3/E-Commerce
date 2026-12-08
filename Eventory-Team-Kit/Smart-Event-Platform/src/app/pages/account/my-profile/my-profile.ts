import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 38 — My Profile. Owner: P6 — Amani. Task(s): AMA-05 in tasks/amani.md.
// TODO(P6 Amani): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-my-profile',
  imports: [PagePlaceholder],
  templateUrl: './my-profile.html',
  styleUrl: './my-profile.css',
})
export class MyProfile {
  protected readonly assignment: PageAssignment = {
    number: '38',
    title: 'My Profile',
    owner: 'P6 — Amani',
    area: 'Profiles & Companies',
    briefSection: 'Customer Account (brief pages 36–40)',
    intendedUser: 'Customer / Company / Service provider',
    route: '/account/profile',
    responsibilities: [
      'View and edit personal info and contact details (Abdallah\'s MockAPI users profile).',
      'Change the password through Firebase using Abdallah\'s auth contract — never store passwords in MockAPI.',
      'Show linked purchases (Ahmad), rentals (Ghaith) and bookings (Abdallah).',
      'For company and service provider accounts, show the related company information.',
    ],
    ownResources: 'companies (Companies API — Amani)',
    sharedResources: 'users, bookings, events (Abdallah), orders (Ahmad), rentals (Ghaith)',
    relatedPages: 'My Addresses (Amani), My Orders (Ahmad), My Rentals (Ghaith), My Bookings (Abdallah)',
    tasks: 'AMA-05',
    taskFile: 'tasks/amani.md',
  };
}
