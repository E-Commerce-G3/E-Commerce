import { Component, ElementRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AiLauncher } from '../../shared/ai/ai-launcher';
import { Logo } from '../../shared/logo/logo';
import { LocaleSwitcher } from '../../shared/i18n/locale';
import { Session } from '../../shared/session';
import { IconName, UiIcon } from '../../shared/ui';

interface NavLink {
  label: string;
  link: string;
}

interface CategoryLink extends NavLink {
  icon: IconName;
}

// Wraps public, marketplace, customer account and transaction pages (01–40).
// Owner: Ghaith (P2), shared UI. Brief page 01: logo, section links, Login and Register buttons and
// global search. Signed-in state comes from Abdallah's auth service (shared/session.ts): guests see
// Login/Register; customers get their account links; companies and admins get their dashboard.
@Component({
  selector: 'app-public-layout',
  imports: [AiLauncher, LocaleSwitcher, Logo, RouterLink, RouterLinkActive, RouterOutlet, UiIcon],
  templateUrl: './public-layout.html',
  styleUrls: ['./public-layout-search.css', './public-layout.css', './public-layout-footer.css'],
  host: {
    '(document:keydown.escape)': 'closeAll()',
    '(document:click)': 'onDocumentClick($event)',
    '(window:scroll)': 'onScroll()',
  },
})
export class PublicLayout {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly router = inject(Router);
  protected readonly session = inject(Session);

  protected readonly mainLinks: CategoryLink[] = [
    { label: 'Equipment', link: '/products', icon: 'equipment' },
    { label: 'Services', link: '/services', icon: 'services' },
    { label: 'Venues', link: '/venues', icon: 'venues' },
    { label: 'Catering', link: '/catering', icon: 'catering' },
    { label: 'Companies', link: '/companies', icon: 'companies' },
  ];

  protected readonly accountLinks: NavLink[] = [
    { label: 'My events', link: '/events' },
    { label: 'My orders', link: '/account/orders' },
    { label: 'My rentals', link: '/account/rentals' },
    { label: 'My bookings', link: '/account/bookings' },
    { label: 'Wishlist', link: '/wishlist' },
    { label: 'My reviews', link: '/account/reviews' },
    { label: 'Profile', link: '/account/profile' },
  ];

  protected readonly footerColumns: { title: string; links: NavLink[] }[] = [
    {
      title: 'Explore',
      links: [
        ...this.mainLinks.map(({ label, link }) => ({ label, link })),
        { label: 'Advanced search', link: '/search' },
        { label: 'AI planner', link: '/ai' },
      ],
    },
    {
      title: 'Plan',
      links: [
        { label: 'Create an event', link: '/events/create' },
        { label: 'My events', link: '/events' },
        { label: 'Wishlist', link: '/wishlist' },
        { label: 'Cart', link: '/cart' },
      ],
    },
    {
      title: 'Eventory',
      links: [
        { label: 'About us', link: '/about' },
        { label: 'Contact us', link: '/contact' },
      ],
    },
    {
      title: 'For businesses',
      links: [
        { label: 'Company dashboard', link: '/company' },
        { label: 'Service provider dashboard', link: '/provider' },
      ],
    },
  ];

  protected readonly year = new Date().getFullYear();
  protected readonly menuOpen = signal(false);
  protected readonly accountOpen = signal(false);
  /** View state only: the header collapses to one row after scrolling; the mini pill re-opens it. */
  private readonly scrolled = signal(false);
  protected readonly expanded = signal(false);
  protected readonly compact = computed(() => this.scrolled() && !this.expanded());
  protected readonly typeLabel = signal('Products');
  /** First letter of the signed-in name for the avatar; null shows the person icon. */
  protected readonly initial = computed(() => {
    const role = this.session.role();
    if (role === 'guest' || role === 'loading') return null;
    return this.session.name().trim().charAt(0).toUpperCase() || null;
  });

  constructor() {
    this.router.events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.closeAll());
  }

  /** Global search: opens Advanced Search (page 10) with the text as ?q= (contract to confirm with Saif). */
  protected search(event: Event, input: HTMLInputElement, type: HTMLSelectElement | null): void {
    event.preventDefault();
    const q = input.value.trim();
    const queryParams: Record<string, string> = {};
    if (q) queryParams['q'] = q;
    if (type && type.value !== 'products') queryParams['type'] = type.value;
    this.closeAll();
    this.router.navigate(['/search'], { queryParams });
  }

  /** Close the account menu after a link inside it is chosen. */
  protected onMenuClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('a')) this.closeAll();
  }

  protected toggleMenu(): void {
    this.accountOpen.set(false);
    this.menuOpen.update((open) => !open);
  }

  protected toggleAccount(): void {
    this.accountOpen.update((open) => !open);
  }

  protected signOut(): void {
    this.closeAll();
    void this.session.signOut();
  }

  protected closeAll(): void {
    this.menuOpen.set(false);
    this.accountOpen.set(false);
    this.expanded.set(false);
  }

  protected onScroll(): void {
    const scrolled = window.scrollY > 24;
    if (scrolled !== this.scrolled()) {
      this.scrolled.set(scrolled);
      if (!scrolled) this.expanded.set(false);
    } else if (this.expanded() && !this.menuOpen()) {
      this.expanded.set(false);
    }
  }

  protected expand(input: HTMLInputElement): void {
    this.expanded.set(true);
    setTimeout(() => input.focus(), 0);
  }

  protected collapse(): void {
    this.expanded.set(false);
  }

  protected optionLabel(select: HTMLSelectElement): string {
    return select.selectedOptions[0]?.text ?? 'Products';
  }

  protected onDocumentClick(event: MouseEvent): void {
    const header = this.host.nativeElement.querySelector('.site-header');
    if (header && !header.contains(event.target as Node)) this.closeAll();
  }
}
