import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiIcon } from './icon';
import { UiPhoto } from './photo';

/** Airbnb photo-first listing card. The whole card is one link. */
@Component({
  selector: 'ui-listing-card',
  imports: [RouterLink, UiPhoto, UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ui-listing-card' },
  template: `
    <a class="card-link" [routerLink]="link()">
      <div class="media">
        <ui-photo [src]="image()" [label]="title()" />
        @if (badge()) {
          <span class="badge">{{ badge() }}</span>
        }
      </div>
      <div class="body">
        <div class="title-row">
          <h3 class="title">{{ title() }}</h3>
          @if (rating() !== null && rating() !== undefined) {
            <span class="rating"><ui-icon name="star" [size]="12" />{{ rating()!.toFixed(1) }}</span>
          }
        </div>
        @if (subtitle()) {
          <p class="sub">{{ subtitle() }}</p>
        }
        @if (meta()) {
          <p class="sub">{{ meta() }}</p>
        }
        @if (unavailable()) {
          <p class="sub off">Unavailable right now</p>
        }
        @if (price()) {
          <p class="price">
            <strong>{{ price() }}</strong>
            @if (priceSuffix()) {
              <span> {{ priceSuffix() }}</span>
            }
            @if (priceNote()) {
              <span class="note"> · {{ priceNote() }}</span>
            }
          </p>
        }
      </div>
    </a>
  `,
  styles: [`
    :host { display: block; min-inline-size: 0; }
    /* Public theme (2026-12-09): a white card with a soft shadow when the page defines --elev-card. */
    .card-link {
      display: flex; flex-direction: column; gap: var(--space-3); block-size: 100%;
      padding: var(--card-pad, 0); color: inherit; text-decoration: none; border-radius: var(--radius-md);
      background: var(--bg); box-shadow: var(--elev-card, none);
      transition: box-shadow var(--motion-base) var(--ease-standard), transform var(--motion-base) var(--ease-standard);
    }
    :host-context(app-public-layout) { --card-pad: var(--space-3) var(--space-3) var(--space-4); }
    .card-link:hover { box-shadow: var(--elev-card-hover, none); }
    .card-link:hover .title { color: var(--accent); }
    .card-link:focus-visible { outline: none; box-shadow: var(--focus-ring); }
    .media { position: relative; }
    .media ui-photo { transition: transform var(--motion-base) var(--ease-standard); }
    .card-link:hover .media ui-photo { transform: scale(1.015); }
    .badge {
      position: absolute; inset-block-start: var(--space-3); inset-inline-start: var(--space-3);
      padding: 4px 10px; border-radius: var(--radius-pill);
      background: var(--bg); color: var(--fg); box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
      font-size: var(--text-xs); font-weight: 600;
    }
    .body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2px; min-inline-size: 0; }
    .title-row { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-2); }
    .body { padding-inline: var(--space-1); }
    .title { flex: 1; min-inline-size: 0; margin: 0; overflow: hidden; font-size: var(--text-base); font-weight: 600; line-height: 1.3; letter-spacing: 0; text-overflow: ellipsis; white-space: nowrap; transition: color var(--motion-fast); }
    .rating { display: inline-flex; flex: none; align-items: center; gap: 4px; font-size: var(--text-sm); }
    .rating ui-icon { color: var(--fg); fill: currentColor; }
    .sub { margin: 0; overflow: hidden; color: var(--muted); font-size: var(--text-sm); text-overflow: ellipsis; white-space: nowrap; }
    .sub.off { color: var(--danger); }
    .price { margin: var(--space-1) 0 0; font-size: var(--text-sm); }
    .price strong { font-weight: 700; color: var(--accent); }
    :host-context(app-public-layout) .price strong { font-family: var(--font-display); font-size: var(--text-base); }
    .note { color: var(--muted); }
  `],
})
export class UiListingCard {
  readonly link = input.required<unknown[] | string>();
  readonly image = input<string | null | undefined>(null);
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly meta = input('');
  readonly rating = input<number | null | undefined>(null);
  readonly badge = input('');
  readonly price = input<string | null>('');
  readonly priceSuffix = input('');
  readonly priceNote = input('');
  readonly unavailable = input(false);
}
