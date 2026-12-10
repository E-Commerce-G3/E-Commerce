import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Logo } from '../../shared/logo/logo';
import { DashboardLayout, SidebarGroup } from '../dashboard-layout';

// Wraps the delivery provider dashboard: partner requests from companies, the orders and rentals to
// prepare and deliver, and the 15% delivery share. Integration 2026-12-09.
// Owner: Ghaith (P2), shared UI.
@Component({
  selector: 'app-delivery-layout',
  imports: [Logo, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: '../dashboard-layout.html',
  styleUrl: '../dashboard-layout.css',
})
export class DeliveryLayout extends DashboardLayout {
  readonly title = 'Delivery';
  readonly groups: SidebarGroup[] = [
    { links: [{ label: 'Dashboard', link: '/delivery/dashboard', icon: 'dashboard' }] },
    {
      title: 'Partners',
      links: [
        { label: 'Partner requests', link: '/delivery/requests', icon: 'inbox' },
        { label: 'Partner companies', link: '/delivery/partners', icon: 'users' },
      ],
    },
    {
      title: 'Work',
      links: [
        { label: 'Delivery requests', link: '/delivery/deliveries', icon: 'truck' },
        { label: 'Earnings', link: '/delivery/earnings', icon: 'wallet' },
      ],
    },
    {
      title: 'Business',
      links: [{ label: 'Delivery profile', link: '/delivery/profile', icon: 'building' }],
    },
  ];
}
