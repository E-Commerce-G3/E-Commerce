import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 36 — Login. Owner: P3 — Abdallah. Task(s): ABD-04, ABD-06 in tasks/abdallah.md.
// TODO(P3 Abdallah): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-login',
  imports: [PagePlaceholder],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  protected readonly assignment: PageAssignment = {
    number: '36',
    title: 'Login',
    owner: 'P3 — Abdallah',
    area: 'Booking, Events & Authentication',
    briefSection: 'Customer Account (brief pages 36–40)',
    intendedUser: 'All users (customer, company, service provider, admin)',
    route: '/login',
    responsibilities: [
      'Firebase Authentication email/password sign-in (Firebase is used only for login and registration).',
      'Read RTDB users/{uid} and block pending and suspended accounts with a clear message.',
      'Navigate by accountType (customer, company, serviceProvider) or admin role (admins/{uid}).',
      'Planned fingerprint / Face ID option: a device-side gate that unlocks a remembered Firebase session — not server-verified. Email/password is required after a full sign-out or on another device.',
      'Validate the email format and required fields.',
    ],
    ownResources: 'users (Auth API — Abdallah) plus Firebase Auth and RTDB',
    sharedResources: 'None',
    relatedPages: 'Register (Abdallah), My Profile (Amani), Manage Users / Manage Companies (Ruaa)',
    tasks: 'ABD-04, ABD-06',
    taskFile: 'tasks/abdallah.md',
  };
}
