import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, isDevMode, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { Session } from '../session';
import { UiIcon } from '../ui';

/** How long a signed-out visitor browses before the reminder slides in. */
const SHOW_AFTER_MS = 30_000;
/** After "Not now" or ×, the reminder stays away this long. */
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;
const SNOOZE_KEY = 'eventory-login-reminder-snoozed-until';
/** Pages where a popup would get in the way. */
const QUIET_PATHS = ['/login', '/register', '/checkout', '/payment', '/rentals/checkout'];

/**
 * Login reminder: a small card that slides in for signed-out visitors after they've browsed for a
 * while, with Log in and Sign up buttons. It doesn't take focus or block the page; Escape, × or
 * "Not now" close it for a few days. After logging in, the visitor comes back to the same page.
 */
@Component({
  selector: 'app-login-reminder',
  imports: [RouterLink, UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.dev]': 'dev',
    '(document:keydown.escape)': 'open() && snooze()',
  },
  template: `
    @if (open()) {
      <aside class="card" role="dialog" aria-modal="false" aria-labelledby="login-reminder-title" aria-describedby="login-reminder-text">
        <button type="button" class="close" aria-label="Close login reminder" (click)="snooze()">
          <ui-icon name="close" [size]="16" />
        </button>

        <div class="head">
          <span class="badge" aria-hidden="true"><ui-icon name="user" [size]="22" /></span>
          <div>
            <h2 id="login-reminder-title">Log in to keep your plans</h2>
            <p id="login-reminder-text">You're browsing as a guest.</p>
          </div>
        </div>

        <ul class="perks">
          <li><ui-icon name="heart" [size]="16" /> Save your wishlist on any device</li>
          <li><ui-icon name="box" [size]="16" /> Track orders, rentals and bookings</li>
          <li><ui-icon name="calendar" [size]="16" /> Plan events and check out faster</li>
        </ul>

        <div class="actions">
          <a class="btn btn-primary" routerLink="/login" [queryParams]="returnTo()" (click)="close()">Log in</a>
          <a class="btn btn-outline" routerLink="/register" (click)="close()">Sign up</a>
        </div>
        <button type="button" class="later" (click)="snooze()">Not now</button>
      </aside>
    }
  `,
  styleUrl: './login-reminder.css',
})
export class LoginReminder {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly dev = isDevMode();

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  private readonly path = computed(() => this.url().split(/[?#]/)[0]);
  private readonly quietPage = computed(() =>
    QUIET_PATHS.some((p) => this.path() === p || this.path().startsWith(p + '/')),
  );

  /** The timer ran out this visit; the card shows whenever the page allows it. */
  private readonly due = signal(false);
  private readonly dismissed = signal(isSnoozed());
  protected readonly open = computed(
    () => this.due() && !this.dismissed() && this.session.role() === 'guest' && !this.quietPage(),
  );
  /** After logging in, come back to the page the visitor was on. */
  protected readonly returnTo = computed(() => (this.path() === '/' ? {} : { returnUrl: this.url() }));

  constructor() {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Start counting once we know the visitor is a guest; stop if they sign in meanwhile.
    effect(() => {
      const guest = this.session.role() === 'guest';
      if (guest && !timer && !this.due() && !this.dismissed()) {
        timer = setTimeout(() => this.due.set(true), SHOW_AFTER_MS);
      } else if (!guest && timer) {
        clearTimeout(timer);
        timer = undefined;
      }
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  }

  /** Followed a button: hide it for this visit only. */
  protected close(): void {
    this.dismissed.set(true);
  }

  /** "Not now", × or Escape: hide it for a few days. */
  protected snooze(): void {
    this.dismissed.set(true);
    try {
      localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS));
    } catch {
      // Storage off: it stays hidden for this visit only.
    }
  }
}

function isSnoozed(): boolean {
  try {
    return Number(localStorage.getItem(SNOOZE_KEY) ?? 0) > Date.now();
  } catch {
    return false;
  }
}
