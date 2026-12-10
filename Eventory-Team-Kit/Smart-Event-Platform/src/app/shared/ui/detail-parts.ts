import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IconName, UiIcon } from './icon';
import { UiPhoto } from './photo';

/** Detail-page photo mosaic: one large photo plus up to four small ones. */
@Component({
  selector: 'ui-photo-mosaic',
  imports: [UiPhoto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ui-photo-mosaic', '[attr.data-count]': 'shown().length' },
  template: `
    @if (shown().length <= 1) {
      <ui-photo class="single" [src]="shown()[0] ?? null" [label]="label()" [alt]="label()" ratio="auto" [rounded]="false" [eager]="true" />
    } @else {
      <ui-photo class="main" [src]="shown()[0]" [label]="label()" [alt]="label()" ratio="auto" [rounded]="false" [eager]="true" />
      <div class="side">
        @for (src of shown().slice(1); track $index) {
          <ui-photo [src]="src" [label]="label()" alt="" ratio="auto" [rounded]="false" />
        }
      </div>
    }
    @if (images().length > 1) {
      <span class="count">1 / {{ images().length }}</span>
    }
  `,
  styles: [`
    :host {
      position: relative; display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-2);
      /* Capped by the screen height too, so the price and booking panel start within the first screen. */
      block-size: clamp(240px, min(34vw, 48vh), 420px); overflow: hidden; border-radius: var(--radius-lg);
    }
    .single { grid-column: 1 / -1; }
    .side { display: grid; grid-template-columns: 1fr 1fr; grid-auto-rows: 1fr; gap: var(--space-2); min-block-size: 0; }
    :host([data-count='2']) .side { grid-template-columns: 1fr; }
    :host([data-count='3']) .side { grid-template-columns: 1fr; }
    :host([data-count='4']) .side > :first-child { grid-column: 1 / -1; }
    ui-photo { block-size: 100%; transition: filter var(--motion-base); }
    ui-photo:hover { filter: brightness(0.92); }
    .count { display: none; }
    @media (max-width: 767px) {
      :host { grid-template-columns: 1fr; block-size: auto; aspect-ratio: 4 / 3; margin-inline: calc(-1 * var(--container-gutter-phone)); border-radius: 0; }
      .side { display: none; }
      .count {
        position: absolute; inset-block-end: var(--space-3); inset-inline-end: var(--space-3); display: block;
        padding: 2px 10px; border-radius: var(--radius-sm); background: rgba(0, 0, 0, 0.6); color: var(--accent-on); font-size: var(--text-xs); font-weight: 600;
      }
    }
  `],
})
export class UiPhotoMosaic {
  readonly images = input<readonly (string | null | undefined)[]>([]);
  readonly label = input('');
  protected readonly shown = computed(() => this.images().filter((s): s is string => !!s).slice(0, 5));
}

/** Sticky right-rail booking / buy panel. */
@Component({
  selector: 'ui-reserve-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ui-reserve-card' },
  template: `
    <div class="price"><ng-content select="[reservePrice]" /></div>
    <div class="fields"><ng-content /></div>
    <div class="actions"><ng-content select="[reserveActions]" /></div>
    @if (note()) {
      <p class="note">{{ note() }}</p>
    }
    <div class="breakdown"><ng-content select="[reserveBreakdown]" /></div>
  `,
  styles: [`
    :host {
      display: grid; gap: var(--space-5); padding: var(--space-6);
      border: 1px solid var(--border); border-radius: var(--radius-lg); background: var(--bg); box-shadow: var(--elev-raised);
    }
    .price { font-size: var(--text-sm); color: var(--muted); }
    .price ::ng-deep strong { color: var(--fg); font-size: var(--text-xl); font-weight: 600; }
    .fields:empty, .breakdown:empty, .price:empty { display: none; }
    .fields { display: grid; gap: var(--space-3); }
    .actions { display: grid; gap: var(--space-2); }
    .note { margin: calc(-1 * var(--space-2)) 0 0; color: var(--muted); font-size: var(--text-sm); text-align: center; }
    .breakdown { display: grid; gap: var(--space-3); padding-block-start: var(--space-5); border-block-start: 1px solid var(--border); font-size: var(--text-base); }
  `],
})
export class UiReserveCard {
  readonly note = input('');
}

export interface Highlight {
  icon: IconName;
  title: string;
  text?: string;
}

/** Detail-page highlights: icon + title + one line. Only real facts. */
@Component({
  selector: 'ui-highlights',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ui-highlights' },
  template: `
    @for (h of items(); track h.title) {
      <div class="item">
        <ui-icon [name]="h.icon" [size]="24" />
        <div>
          <p class="t">{{ h.title }}</p>
          @if (h.text) {
            <p class="s">{{ h.text }}</p>
          }
        </div>
      </div>
    }
  `,
  styles: [`
    :host { display: grid; gap: var(--space-5); }
    .item { display: grid; grid-template-columns: 24px 1fr; align-items: start; gap: var(--space-5); }
    .t { margin: 0; font-weight: 600; }
    .s { margin: 2px 0 0; color: var(--muted); font-size: var(--text-sm); }
  `],
})
export class UiHighlights {
  readonly items = input<Highlight[]>([]);
}

/** Big average rating with five distribution bars. */
@Component({
  selector: 'ui-rating-summary',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ui-rating-summary' },
  template: `
    <div class="avg">
      <span class="num">{{ average() === null ? '–' : average()!.toFixed(1) }}</span>
      <span class="meta"><ui-icon name="star" [size]="14" /> {{ count() }} {{ count() === 1 ? 'review' : 'reviews' }}</span>
    </div>
    @if (bars().length) {
      <ol class="bars">
        @for (n of bars(); track $index) {
          <li>
            <span class="lbl">{{ 5 - $index }}</span>
            <span class="track"><span class="fill" [style.inline-size.%]="max() ? (n / max()) * 100 : 0"></span></span>
          </li>
        }
      </ol>
    }
  `,
  styles: [`
    :host { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: var(--space-8); }
    .avg { display: grid; gap: var(--space-1); }
    .num { font-size: var(--text-3xl); font-weight: 700; line-height: 1; letter-spacing: var(--tracking-display); }
    .meta { display: inline-flex; align-items: center; gap: 4px; color: var(--muted); font-size: var(--text-sm); }
    .bars { display: grid; gap: 6px; max-inline-size: 280px; margin: 0; padding: 0; list-style: none; }
    li { display: grid; grid-template-columns: 12px 1fr; align-items: center; gap: var(--space-3); font-size: var(--text-xs); color: var(--muted); }
    .track { block-size: 4px; border-radius: var(--radius-pill); background: var(--border-soft); overflow: hidden; }
    .fill { display: block; block-size: 100%; background: var(--fg); }
    @media (max-width: 479px) { :host { grid-template-columns: 1fr; gap: var(--space-4); } }
  `],
})
export class UiRatingSummary {
  readonly average = input<number | null>(null);
  readonly count = input(0);
  /** Counts for 5, 4, 3, 2, 1 stars. */
  readonly bars = input<number[]>([]);
  protected readonly max = computed(() => Math.max(0, ...this.bars()));
}
