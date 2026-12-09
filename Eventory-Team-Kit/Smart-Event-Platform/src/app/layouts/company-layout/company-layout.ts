import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Logo } from '../../shared/logo/logo';
import { DashboardLayout, SidebarGroup } from '../dashboard-layout';

// Wraps the company / service provider dashboard (pages 41–50). Owner: Ghaith (P2), shared UI.
@Component({
  selector: 'app-company-layout',
  imports: [Logo, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: '../dashboard-layout.html',
  styleUrl: '../dashboard-layout.css',
})
export class CompanyLayout extends DashboardLayout {
  readonly title = 'Company';
  readonly groups: SidebarGroup[] = [
    { links: [{ label: 'Dashboard', link: '/company/dashboard', icon: 'dashboard' }] },
    {
      title: 'Catalog',
      links: [
        { label: 'Products', link: '/company/products', icon: 'box' },
        { label: 'Inventory', link: '/company/inventory', icon: 'layers' },
        { label: 'Services', link: '/company/services', icon: 'briefcase' },
      ],
    },
    {
      title: 'Requests',
      links: [
        { label: 'Orders', link: '/company/orders', icon: 'bag' },
        { label: 'Rentals', link: '/company/rentals', icon: 'cycle' },
        { label: 'Bookings', link: '/company/bookings', icon: 'calendarCheck' },
        { label: 'Availability', link: '/company/availability', icon: 'calendar' },
      ],
    },
    {
      title: 'Business',
      links: [
        { label: 'Financial reports', link: '/company/reports', icon: 'chart' },
        { label: 'Company profile', link: '/company/profile', icon: 'building' },
      ],
    },
  ];
}
