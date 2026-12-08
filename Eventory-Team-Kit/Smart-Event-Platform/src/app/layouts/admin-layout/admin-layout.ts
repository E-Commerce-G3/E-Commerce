import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Logo } from '../../shared/logo/logo';
import { DashboardLayout, SidebarGroup } from '../dashboard-layout';

// Wraps the admin dashboard (pages 51–59, all owned by Ruaa). Owner of the layout: Ghaith (P2), shared UI.
@Component({
  selector: 'app-admin-layout',
  imports: [Logo, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: '../dashboard-layout.html',
  styleUrl: '../dashboard-layout.css',
})
export class AdminLayout extends DashboardLayout {
  readonly title = 'Admin';
  readonly groups: SidebarGroup[] = [
    { links: [{ label: 'Dashboard', link: '/admin/dashboard', icon: 'dashboard' }] },
    {
      title: 'People',
      links: [
        { label: 'Users', link: '/admin/users', icon: 'users' },
        { label: 'Companies', link: '/admin/companies', icon: 'building' },
      ],
    },
    {
      title: 'Catalog',
      links: [
        { label: 'Products', link: '/admin/products', icon: 'box' },
        { label: 'Services & venues', link: '/admin/services-venues', icon: 'briefcase' },
        { label: 'Categories', link: '/admin/categories', icon: 'tag' },
      ],
    },
    {
      title: 'Activity',
      links: [
        { label: 'Orders & rentals', link: '/admin/orders-rentals', icon: 'bag' },
        { label: 'Bookings', link: '/admin/bookings', icon: 'calendarCheck' },
        { label: 'Reports & analytics', link: '/admin/reports', icon: 'chart' },
      ],
    },
  ];
}
