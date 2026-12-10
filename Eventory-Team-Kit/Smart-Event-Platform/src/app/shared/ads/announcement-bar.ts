import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiIcon } from '../ui';
import { ANNOUNCEMENTS, ANNOUNCEMENTS_VERSION } from './ads';

/** How long each message stays before the next one rolls in. */
const MESSAGE_MS = 5000;
const DISMISS_KEY = 'eventory-announcements-closed';

/**
 * Announcement bar above the public header (site ad). Messages come from ads.ts.
 * Messages roll up one after another; hover or keyboard focus holds the current one.
 * Closing it hides it until ANNOUNCEMENTS_VERSION changes.
 */
@Component({
  selector: 'app-announcement-bar',
  imports: [RouterLink, UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <aside
        class="bar"
        aria-label="Announcements"
        (pointerenter)="held.set(true)"
        (pointerleave)="held.set(false)"
        (focusin)="held.set(true)"
        (focusout)="held.set(false)"
      >
        <div class="track" aria-live="off">
          @for (m of messages; track m.id; let i = $index) {
            <p class="msg" [class.active]="i === index()" [class.leaving]="i === leaving()"
               [attr.aria-hidden]="i !== index()" [attr.inert]="i !== index() ? '' : null">
              <ui-icon class="msg-icon" name="sparkles" [size]="14" />
              <span class="msg-text">{{ m.text }}</span>
              @if (m.link) {
                <a class="msg-link" [routerLink]="m.link">{{ m.linkLabel }}</a>
              }
            </p>
          }
        </div>
        <button type="button" class="close" aria-label="Close announcements" (click)="dismiss()">
          <ui-icon name="close" [size]="16" />
        </button>
      </aside>
    }
  `,
  styleUrl: './announcement-bar.css',
})
export class AnnouncementBar {
  protected readonly messages = ANNOUNCEMENTS;
  protected readonly index = signal(0);
  protected readonly leaving = signal<number | null>(null);
  protected readonly held = signal(false);
  private readonly closed = signal(readClosed());
  protected readonly visible = computed(() => !this.closed() && this.messages.length > 0);

  constructor() {
    if (this.messages.length < 2) return;
    const timer = setInterval(() => {
      if (this.held() || this.closed()) return;
      this.leaving.set(this.index());
      this.index.set((this.index() + 1) % this.messages.length);
    }, MESSAGE_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected dismiss(): void {
    this.closed.set(true);
    try {
      localStorage.setItem(DISMISS_KEY, ANNOUNCEMENTS_VERSION);
    } catch {
      // Private mode or storage off: the bar stays closed for this visit only.
    }
  }
}

function readClosed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === ANNOUNCEMENTS_VERSION;
  } catch {
    return false;
  }
}
