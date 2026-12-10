import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiIcon } from '../ui';
import { CAMPAIGNS } from './ads';

/** How long each campaign stays on screen while the banner plays. */
const SLIDE_MS = 6500;
/** A horizontal swipe longer than this changes the slide on touch screens. */
const SWIPE_PX = 48;

/**
 * Animated campaign banner (home page ad). Campaigns come from ads.ts.
 * The active dot's progress bar is a CSS animation; when it ends the banner moves on, so hover,
 * keyboard focus and the pause button all stop the timer by pausing that one animation.
 * With reduced motion the banner doesn't play on its own and slides change without movement.
 */
@Component({
  selector: 'app-promo-banner',
  imports: [RouterLink, UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.--promo-duration]': "slideMs + 'ms'",
    '[class.is-paused]': 'paused()',
  },
  template: `
    <section
      class="promo"
      aria-roledescription="carousel"
      aria-label="Offers on Eventory"
      (pointerenter)="onHover($event, true)"
      (pointerleave)="onHover($event, false)"
      (focusin)="onFocusIn($event)"
      (focusout)="onFocusOut($event)"
      (pointerdown)="onPointerDown($event)"
      (pointerup)="onPointerUp($event)"
      (keydown.arrowleft)="step(-1)"
      (keydown.arrowright)="step(1)"
    >
      <div class="slides" [attr.aria-live]="userPaused() ? 'polite' : 'off'">
        @for (c of campaigns; track c.id; let i = $index) {
          <article
            class="slide"
            [class.active]="i === index()"
            [attr.aria-hidden]="i !== index()"
            [attr.inert]="i !== index() ? '' : null"
            role="group"
            aria-roledescription="slide"
            [attr.aria-label]="i + 1 + ' of ' + campaigns.length + ': ' + c.tag"
          >
            <img class="slide-photo" [src]="c.image" alt="" [attr.loading]="i === 0 ? 'eager' : 'lazy'" draggable="false" />
            <div class="slide-copy">
              <p class="slide-tag"><ui-icon [name]="c.icon" [size]="16" /> {{ c.tag }}</p>
              <h2 class="slide-title">{{ c.title }}</h2>
              <p class="slide-text">{{ c.text }}</p>
              <a class="btn btn-primary btn-lg slide-cta" [routerLink]="c.link" [queryParams]="c.query">
                {{ c.cta }} <ui-icon name="arrow-right" [size]="18" />
              </a>
            </div>
          </article>
        }
      </div>

      <div class="controls">
        <div class="dots">
          @for (c of campaigns; track c.id; let i = $index) {
            <button
              type="button"
              class="dot"
              [class.active]="i === index()"
              [attr.aria-label]="'Show offer ' + (i + 1) + ': ' + c.tag"
              [attr.aria-current]="i === index() ? 'true' : null"
              (click)="go(i)"
            >
              <span class="dot-fill" (animationend)="onSlideTimeUp(i)"></span>
            </button>
          }
        </div>
        <div class="arrows">
          <button type="button" class="ctrl" [attr.aria-label]="userPaused() ? 'Play offers' : 'Pause offers'" (click)="userPaused.set(!userPaused())">
            @if (userPaused()) {
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
            } @else {
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" /></svg>
            }
          </button>
          <button type="button" class="ctrl" aria-label="Previous offer" (click)="step(-1)"><ui-icon name="chevron-left" [size]="18" /></button>
          <button type="button" class="ctrl" aria-label="Next offer" (click)="step(1)"><ui-icon name="chevron-right" [size]="18" /></button>
        </div>
      </div>
    </section>
  `,
  styleUrl: './promo-banner.css',
})
export class PromoBanner {
  protected readonly campaigns = CAMPAIGNS;
  protected readonly slideMs = SLIDE_MS;

  protected readonly index = signal(0);
  protected readonly hovering = signal(false);
  protected readonly focused = signal(false);
  protected readonly userPaused = signal(false);
  protected readonly paused = computed(() => this.userPaused() || this.hovering() || this.focused());

  private pointerStartX: number | null = null;

  protected go(i: number): void {
    const n = this.campaigns.length;
    this.index.set(((i % n) + n) % n);
  }

  protected step(delta: number): void {
    // In RTL the arrows point the other way, but "next" still means the next offer.
    this.go(this.index() + delta);
  }

  /** The active dot's progress bar finished: show the next campaign. */
  protected onSlideTimeUp(i: number): void {
    if (i === this.index() && !this.paused()) this.step(1);
  }

  /** Only a mouse pauses on hover; a tap on a phone shouldn't stop the banner for good. */
  protected onHover(event: PointerEvent, inside: boolean): void {
    if (event.pointerType === 'mouse') this.hovering.set(inside);
  }

  /** Keyboard focus pauses the banner; a mouse click on a dot or arrow doesn't stop it for good. */
  protected onFocusIn(event: FocusEvent): void {
    if ((event.target as Element).matches(':focus-visible')) this.focused.set(true);
  }

  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (!next || !(event.currentTarget as HTMLElement).contains(next)) this.focused.set(false);
  }

  protected onPointerDown(event: PointerEvent): void {
    this.pointerStartX = event.pointerType === 'mouse' ? null : event.clientX;
  }

  protected onPointerUp(event: PointerEvent): void {
    if (this.pointerStartX === null) return;
    const dx = event.clientX - this.pointerStartX;
    this.pointerStartX = null;
    if (Math.abs(dx) < SWIPE_PX) return;
    const rtl = getComputedStyle(event.currentTarget as Element).direction === 'rtl';
    this.step((dx < 0) !== rtl ? 1 : -1);
  }
}
