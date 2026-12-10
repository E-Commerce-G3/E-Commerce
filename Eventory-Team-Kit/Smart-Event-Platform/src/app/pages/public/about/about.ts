import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconName, UiIcon, UiPhoto } from '../../../shared/ui';

// Page 02 — About Us. Owner: P4 — Saif. Task: SAI-10 in tasks/saif.md.
// Static content from the project brief. The AI content is deferred.
@Component({
  selector: 'app-about',
  imports: [RouterLink, UiIcon, UiPhoto],
  templateUrl: './about.html',
  styleUrls: ['./about.css'],
})
export class About {
  /** Redesign v2 (view only): the page's existing audience and explore copy, as lists for the tiles. */
  protected readonly who: { icon: IconName; title: string; text: string }[] = [
    { icon: 'user', title: 'Customers', text: 'Browse and compare, buy or rent, book services and venues, and plan an event.' },
    { icon: 'building', title: 'Equipment companies', text: 'List products with prices, quantities and rental terms, and manage their orders.' },
    { icon: 'camera', title: 'Service providers', text: 'Show their services and previous work, and accept or reject booking requests.' },
    { icon: 'shield', title: 'Administrators', text: 'Approve accounts, manage categories and listings, and monitor activity.' },
  ];
  protected readonly explore: { icon: IconName; label: string; link: string }[] = [
    { icon: 'equipment', label: 'Browse equipment', link: '/products' },
    { icon: 'services', label: 'Services', link: '/services' },
    { icon: 'venues', label: 'Venues', link: '/venues' },
    { icon: 'catering', label: 'Catering', link: '/catering' },
  ];
}
