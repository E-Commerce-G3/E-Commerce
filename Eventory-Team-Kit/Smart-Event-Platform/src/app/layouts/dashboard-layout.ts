import { computed, DestroyRef, Directive, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { Session } from '../shared/session';

/** Outline icons on a 24px grid, drawn as stroke paths (no icon library). */
export const SIDEBAR_ICONS = {
  dashboard: ['M4 4h7v7H4z', 'M13 4h7v4h-7z', 'M13 10h7v10h-7z', 'M4 13h7v7H4z'],
  box: ['M12 3l8 4.5v9L12 21l-8-4.5v-9z', 'M4 7.5l8 4.5 8-4.5', 'M12 12v9'],
  layers: ['M3 7l9-4 9 4-9 4z', 'M3 12l9 4 9-4', 'M3 17l9 4 9-4'],
  briefcase: ['M4 8h16v11H4z', 'M9 8V5h6v3', 'M4 13h16'],
  bag: ['M5 8h14l-1 12H6z', 'M9 8V6a3 3 0 0 1 6 0v2'],
  cycle: ['M4 10a8 8 0 0 1 14-4l2 2', 'M20 4v4h-4', 'M20 14a8 8 0 0 1-14 4l-2-2', 'M4 20v-4h4'],
  calendarCheck: ['M4 6h16v14H4z', 'M4 10h16', 'M8 3v4', 'M16 3v4', 'M9 15l2 2 4-4'],
  calendar: ['M4 6h16v14H4z', 'M4 10h16', 'M8 3v4', 'M16 3v4', 'M8 14h.01', 'M12 14h.01', 'M16 14h.01', 'M8 17h.01', 'M12 17h.01'],
  chart: ['M4 20h16', 'M7 16v-5', 'M12 16V7', 'M17 16v-8'],
  building: ['M5 21V5h10v16', 'M15 9h4v12', 'M8 8h4', 'M8 12h4', 'M8 16h4', 'M3 21h18'],
  users: ['M5 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0', 'M2 21a7 7 0 0 1 14 0', 'M16 3.5a4 4 0 0 1 0 7', 'M22 21a7 7 0 0 0-5-6.7'],
  tag: ['M3 12V4h8l10 10-8 8z', 'M7.5 7.5h.01'],
  truck: ['M3 6h11v10H3z', 'M14 10h4l3 3v3h-7', 'M5 18.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0', 'M16 18.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0'],
  inbox: ['M4 13l2-8h12l2 8', 'M4 13v6h16v-6', 'M4 13h5l1 2h4l1-2h5'],
  wallet: ['M4 7h15v12H4z', 'M4 7l11-3v3', 'M15 13h4'],
  home: ['M4 11l8-7 8 7', 'M6 9.5V20h12V9.5'],
  logout: ['M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3', 'M10 17l-5-5 5-5', 'M5 12h11'],
  help: ['M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0', 'M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6', 'M12 17h.01'],
  panel: ['M4 5h16v14H4z', 'M9 5v14'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  menu: ['M4 7h16', 'M4 12h16', 'M4 17h16'],
} as const;

export type SidebarIcon = keyof typeof SIDEBAR_ICONS;

export interface SidebarGroup {
  title?: string;
  links: { label: string; link: string; icon: SidebarIcon }[];
}

const PIN_KEY = 'eventory-sidebar-pinned';
const CLOSE_DELAY_MS = 350;

/**
 * Shared behaviour for the company and admin layouts (owner: Ghaith, P2), modelled on the
 * tender project's workspace sidebar:
 *  - Wide screens: an icon rail that opens while the pointer or keyboard focus is on it; the
 *    toggle pins it open (remembered for the browser session). Like the tender project, the
 *    page moves over whenever the sidebar is open (hover or pinned).
 *  - Phones (≤650px): a card at the top; the toggle shows or hides the links.
 * The signed-in account block (name, sign out) comes with Abdallah's auth service.
 */
@Directive({
  host: { '(document:keydown.escape)': 'closeAll()' },
})
export abstract class DashboardLayout {
  abstract readonly title: string;
  abstract readonly groups: SidebarGroup[];

  protected readonly icons = SIDEBAR_ICONS;

  private readonly router = inject(Router);
  protected readonly session = inject(Session);
  private readonly mobileQuery = matchMedia('(max-width: 650px)');
  private readonly hoverQuery = matchMedia('(hover: hover) and (pointer: fine)');
  private closeTimer?: ReturnType<typeof setTimeout>;

  protected readonly isMobile = signal(this.mobileQuery.matches);
  private readonly canHover = signal(this.hoverQuery.matches);
  protected readonly pinned = signal(readPinned());
  protected readonly menuOpen = signal(false);
  private readonly peek = signal(false);
  private readonly url = signal(this.router.url);

  protected readonly expanded = computed(() =>
    this.isMobile() ? this.menuOpen() : this.pinned() || this.peek(),
  );

  protected readonly toggleIcon = computed(() => {
    if (!this.isMobile()) return this.icons.panel;
    return this.menuOpen() ? this.icons.close : this.icons.menu;
  });

  protected readonly toggleLabel = computed(() => {
    if (this.isMobile()) return this.menuOpen() ? 'Close menu' : 'Open menu';
    if (this.canHover()) return this.pinned() ? 'Unpin sidebar' : 'Pin sidebar open';
    return this.pinned() ? 'Collapse sidebar' : 'Expand sidebar';
  });

  protected readonly currentLabel = computed(() => {
    const path = this.url().split(/[?#]/)[0];
    const links = this.groups.flatMap((group) => group.links);
    return links.find((item) => path === item.link || path.startsWith(item.link + '/'))?.label ?? '';
  });

  constructor() {
    const onMedia = () => {
      this.isMobile.set(this.mobileQuery.matches);
      this.canHover.set(this.hoverQuery.matches);
    };
    this.mobileQuery.addEventListener('change', onMedia);
    this.hoverQuery.addEventListener('change', onMedia);
    inject(DestroyRef).onDestroy(() => {
      this.mobileQuery.removeEventListener('change', onMedia);
      this.hoverQuery.removeEventListener('change', onMedia);
      clearTimeout(this.closeTimer);
    });

    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        this.url.set(event.urlAfterRedirects);
        this.menuOpen.set(false);
      });
  }

  protected toggle(): void {
    if (this.isMobile()) {
      this.menuOpen.update((open) => !open);
      return;
    }
    const pinned = !this.pinned();
    this.pinned.set(pinned);
    if (!pinned) this.peek.set(false);
    try {
      sessionStorage.setItem(PIN_KEY, String(pinned));
    } catch {
      // Pinning still works for this page.
    }
  }

  protected onPointerEnter(): void {
    clearTimeout(this.closeTimer);
    if (!this.isMobile() && this.canHover()) this.peek.set(true);
  }

  protected onPointerLeave(): void {
    if (this.isMobile() || this.pinned()) return;
    clearTimeout(this.closeTimer);
    this.closeTimer = setTimeout(() => this.peek.set(false), CLOSE_DELAY_MS);
  }

  protected onFocusIn(event: FocusEvent): void {
    clearTimeout(this.closeTimer);
    const target = event.target as HTMLElement;
    if (!this.isMobile() && !target.classList.contains('toggle')) this.peek.set(true);
  }

  protected onFocusOut(event: FocusEvent): void {
    const sidebar = event.currentTarget as HTMLElement;
    if (!sidebar.contains(event.relatedTarget as Node | null) && !sidebar.matches(':hover')) this.peek.set(false);
  }

  /** After choosing a link on a phone: close the menu (the same link does not navigate). */
  protected signOut(): void {
    this.menuOpen.set(false);
    void this.session.signOut();
  }

  protected afterNavigate(): void {
    this.menuOpen.set(false);
  }

  protected closeAll(): void {
    this.menuOpen.set(false);
    this.peek.set(false);
  }
}

function readPinned(): boolean {
  try {
    return sessionStorage.getItem(PIN_KEY) === 'true';
  } catch {
    return false;
  }
}
