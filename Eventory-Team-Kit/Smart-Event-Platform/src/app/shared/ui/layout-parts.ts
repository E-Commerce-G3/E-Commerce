import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconName, UiIcon } from './icon';

/** Section heading row with an optional "Show all" link. */
@Component({
  selector: 'ui-section',
  imports: [RouterLink, UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ui-section' },
  template: `
    <div class="head">
      <div class="text">
        <h2>{{ title() }}</h2>
        @if (subtitle()) {
          <p>{{ subtitle() }}</p>
        }
      </div>
      @if (actionLabel() && actionLink()) {
        <a class="action" [routerLink]="actionLink()">{{ actionLabel() }} <ui-icon name="chevron-right" [size]="16" /></a>
      }
    </div>
    <ng-content />
  `,
  styles: [`
    :host { display: block; }
    .head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-4); margin-block-end: var(--space-5); }
    h2 { margin: 0; font-size: var(--text-xl); font-weight: 600; letter-spacing: -0.02em; }
    p { margin: var(--space-1) 0 0; color: var(--muted); font-size: var(--text-sm); }
    .action { display: inline-flex; flex: none; align-items: center; gap: 2px; min-block-size: 44px; color: var(--fg); font-size: var(--text-sm); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
  `],
})
export class UiSection {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly actionLabel = input('');
  readonly actionLink = input<unknown[] | string | null>(null);
}

/** Horizontal snap-scrolling row with prev/next buttons on desktop. */
@Component({
  selector: 'ui-scroller',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ui-scroller' },
  template: `
    <button type="button" class="nav prev" aria-label="Scroll left" [disabled]="atStart()" (click)="scroll(-1)"><ui-icon name="chevron-left" [size]="16" /></button>
    <div class="track" #track (scroll)="update()"><ng-content /></div>
    <button type="button" class="nav next" aria-label="Scroll right" [disabled]="atEnd()" (click)="scroll(1)"><ui-icon name="chevron-right" [size]="16" /></button>
  `,
  styles: [`
    :host { position: relative; display: block; }
    .track {
      display: grid; grid-auto-flow: column; grid-auto-columns: var(--scroller-item, 280px); gap: var(--space-6);
      overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; padding-block: 2px;
    }
    .track::-webkit-scrollbar { display: none; }
    .track > ::ng-deep * { scroll-snap-align: start; }
    .nav {
      position: absolute; inset-block-start: calc(var(--scroller-item, 280px) * 0.375 - 16px); z-index: 2;
      display: grid; place-items: center; inline-size: 32px; block-size: 32px;
      border: 1px solid var(--border); border-radius: var(--radius-pill); background: var(--bg); color: var(--fg);
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.16); cursor: pointer;
      transition: opacity var(--motion-fast), transform var(--motion-fast);
    }
    .nav:hover { transform: scale(1.06); }
    .nav:disabled { opacity: 0; pointer-events: none; }
    .prev { inset-inline-start: -16px; }
    .next { inset-inline-end: -16px; }
    @media (max-width: 767px) { .nav { display: none; } .track { gap: var(--space-4); grid-auto-columns: var(--scroller-item-sm, 240px); } }
  `],
})
export class UiScroller {
  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  protected readonly atStart = signal(true);
  protected readonly atEnd = signal(false);

  constructor() {
    afterNextRender(() => this.update());
  }

  protected update(): void {
    const el = this.track().nativeElement;
    const x = Math.abs(el.scrollLeft);
    this.atStart.set(x < 4);
    this.atEnd.set(x + el.clientWidth >= el.scrollWidth - 4);
  }

  protected scroll(direction: 1 | -1): void {
    const el = this.track().nativeElement;
    const rtl = getComputedStyle(el).direction === 'rtl' ? -1 : 1;
    el.scrollBy({ left: direction * rtl * el.clientWidth * 0.8, behavior: 'smooth' });
  }
}

export interface RailItem {
  key: string;
  label: string;
  icon: IconName;
  link?: unknown[] | string;
}

/** Airbnb category rail: icon over label, active underline, horizontal scroll. */
@Component({
  selector: 'ui-category-rail',
  imports: [RouterLink, UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ui-category-rail' },
  template: `
    <nav class="rail" [attr.aria-label]="label()">
      @for (item of items(); track item.key) {
        @if (item.link) {
          <a class="item" [class.active]="item.key === active()" [routerLink]="item.link" [attr.aria-current]="item.key === active() ? 'page' : null">
            <ui-icon [name]="item.icon" [size]="24" /><span>{{ item.label }}</span>
          </a>
        } @else {
          <button type="button" class="item" [class.active]="item.key === active()" [attr.aria-pressed]="item.key === active()" (click)="select.emit(item.key)">
            <ui-icon [name]="item.icon" [size]="24" /><span>{{ item.label }}</span>
          </button>
        }
      }
    </nav>
  `,
  styles: [`
    :host { display: block; min-inline-size: 0; }
    .rail { display: flex; gap: var(--space-8); overflow-x: auto; scrollbar-width: none; }
    .rail::-webkit-scrollbar { display: none; }
    .item {
      display: flex; flex: none; flex-direction: column; align-items: center; gap: 6px; min-inline-size: 44px;
      padding: var(--space-3) 0 10px; border: 0; border-block-end: 2px solid transparent; background: none;
      color: var(--muted); font: inherit; font-size: var(--text-xs); font-weight: 600; white-space: nowrap; text-decoration: none; cursor: pointer;
      transition: color var(--motion-fast), border-color var(--motion-fast);
    }
    .item:hover { color: var(--fg); border-block-end-color: var(--border); }
    .item.active { color: var(--fg); border-block-end-color: var(--fg); }
    /* Inset: the scrolling rail would clip an outer ring. */
    .item:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--fg); border-radius: var(--radius-sm); }
    .item ui-icon { opacity: 0.85; }
    .item.active ui-icon { opacity: 1; }
  `],
})
export class UiCategoryRail {
  readonly items = input.required<RailItem[]>();
  readonly active = input<string | null>(null);
  readonly label = input('Categories');
  readonly select = output<string>();
}

/** Mobile-only bar fixed to the bottom of the viewport. */
@Component({
  selector: 'ui-sticky-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ui-sticky-bar' },
  template: `
    <div class="bar">
      <div class="info"><ng-content select="[barInfo]" /></div>
      <div class="actions"><ng-content /></div>
    </div>
    <div class="spacer" aria-hidden="true"></div>
  `,
  styles: [`
    :host { display: none; }
    .bar {
      position: fixed; inset-inline: 0; inset-block-end: 0; z-index: 40;
      display: flex; align-items: center; justify-content: space-between; gap: var(--space-4);
      padding: var(--space-3) var(--space-6) calc(var(--space-3) + env(safe-area-inset-bottom));
      border-block-start: 1px solid var(--border); background: var(--bg);
    }
    .info { min-inline-size: 0; font-size: var(--text-sm); }
    .actions { display: flex; flex: none; gap: var(--space-2); }
    .spacer { block-size: 84px; }
    @media (max-width: 1023px) { :host { display: block; } }
    /* Phones: sit on top of the public layout's 64px bottom tab bar. */
    @media (max-width: 767px) { .bar { inset-block-end: 64px; } .spacer { block-size: 84px; } }
  `],
})
export class UiStickyBar {}

/** Centred empty state with icon, title, text and projected actions. */
@Component({
  selector: 'ui-empty-state',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ui-empty-state' },
  template: `
    <span class="icon"><ui-icon [name]="icon()" [size]="28" /></span>
    <h2>{{ title() }}</h2>
    @if (text()) {
      <p>{{ text() }}</p>
    }
    <div class="actions"><ng-content /></div>
  `,
  styles: [`
    :host { display: grid; justify-items: center; gap: var(--space-3); padding: var(--space-12) var(--space-6); text-align: center; }
    .icon { display: grid; place-items: center; inline-size: 64px; block-size: 64px; border-radius: var(--radius-pill); background: var(--surface-warm); color: var(--fg); }
    h2 { margin: var(--space-2) 0 0; font-size: var(--text-xl); font-weight: 600; }
    p { max-inline-size: 420px; margin: 0; color: var(--muted); }
    .actions { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-3); margin-block-start: var(--space-3); }
    .actions:empty { display: none; }
  `],
})
export class UiEmptyState {
  readonly icon = input<IconName>('search');
  readonly title = input.required<string>();
  readonly text = input('');
}

/** Loading placeholders: listing cards or table rows. */
@Component({
  selector: 'ui-skeleton-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ui-skeleton-grid', role: 'status', 'aria-label': 'Loading' },
  template: `
    @if (variant() === 'card') {
      <div class="grid-listings">
        @for (i of slots(); track i) {
          <div class="card"><div class="sk photo"></div><div class="sk line"></div><div class="sk line short"></div></div>
        }
      </div>
    } @else {
      <div class="rows">
        @for (i of slots(); track i) {
          <div class="row"><div class="sk dot"></div><div class="sk line"></div><div class="sk line short"></div></div>
        }
      </div>
    }
  `,
  styles: [`
    :host { display: block; }
    .card { display: grid; gap: var(--space-2); }
    .sk { border-radius: var(--radius-sm); background: linear-gradient(90deg, var(--surface-warm) 25%, var(--border-soft) 50%, var(--surface-warm) 75%); background-size: 200% 100%; animation: sk 1.4s ease-in-out infinite; }
    .photo { aspect-ratio: 4 / 3; border-radius: var(--radius-md); }
    .line { block-size: 14px; }
    .short { inline-size: 55%; }
    .rows { display: grid; gap: var(--space-4); }
    .row { display: grid; grid-template-columns: 40px 1fr 120px; align-items: center; gap: var(--space-4); }
    .dot { inline-size: 40px; block-size: 40px; border-radius: var(--radius-pill); }
    @keyframes sk { from { background-position: 200% 0; } to { background-position: -200% 0; } }
    @media (prefers-reduced-motion: reduce) { .sk { animation: none; } }
  `],
})
export class UiSkeletonGrid {
  readonly count = input(8);
  readonly variant = input<'card' | 'row'>('card');
  protected slots(): number[] {
    return Array.from({ length: this.count() }, (_, i) => i);
  }
}
