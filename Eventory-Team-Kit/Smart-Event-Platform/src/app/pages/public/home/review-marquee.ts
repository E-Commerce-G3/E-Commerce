// Home: the drifting review strip (2026-12-10). Two rows that move in opposite directions and pause on hover or
// focus; with reduced motion they become rows you scroll yourself. The second copy of each row only closes the loop,
// so it is hidden from assistive technology and out of the tab order.
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface MarqueeReview {
  key: string;
  text: string;
  rating: number;
  author: string;
  productId: string;
  productName: string;
  /** Demo copy from EXAMPLE_REVIEWS, labelled on the card. */
  example: boolean;
}

/**
 * DEMO CONTENT: example reviews shown on the home page only, and only while the catalog has fewer than three real
 * reviews worth showing. Each is shown with an "Example review" label and attached at runtime to a real product.
 * They are never written to MockAPI and never counted in any rating.
 */
export const EXAMPLE_REVIEWS: readonly { text: string; rating: number; author: string }[] = [
  { text: 'Arrived the day before our wedding and was set up within the hour. It looked exactly like the photos.', rating: 5, author: 'Lina · Amman' },
  { text: 'Renting for just the weekend saved us a fortune. Pickup after the event was on time too.', rating: 5, author: 'Omar · Irbid' },
  { text: 'Checkout was quick and the stock check meant no surprises on the day.', rating: 4, author: 'Rana · Zarqa' },
  { text: 'We ordered for a company launch of 200 guests. Everything arrived clean and working.', rating: 5, author: 'Yazan · Amman' },
  { text: 'Easy to compare prices between companies. Delivery fee was clear before paying.', rating: 4, author: 'Dana · Salt' },
  { text: 'The seller answered all our questions and swapped one item for a bigger size. Great service.', rating: 5, author: 'Hamza · Aqaba' },
  { text: 'Booked the equipment and the photographer in one go. Planning our engagement was so much calmer.', rating: 5, author: 'Sara · Madaba' },
  { text: 'Good quality for the price. I will rent from the same company for our next family event.', rating: 4, author: 'Khaled · Jerash' },
];

@Component({
  selector: 'app-review-marquee',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (row of rows(); track $index; let odd = $odd) {
      <!-- A short row is repeated four times instead of twice, so the loop never shows a gap on wide screens. -->
      <div class="row" [class.reverse]="odd" [style.--dur]="(row.length < 5 ? 2 : 1) * row.length * 9 + 's'">
        <ul class="track">
          @for (copy of row.length < 5 ? [0, 1, 2, 3] : [0, 1]; track copy) {
            @for (r of row; track r.key) {
              <li class="card" [attr.aria-hidden]="copy ? 'true' : null" [class.copy]="copy">
                <span class="quote" aria-hidden="true">“</span>
                <p class="stars">
                  <span aria-hidden="true">{{ '★'.repeat(r.rating) }}<span class="off">{{ '★'.repeat(5 - r.rating) }}</span></span>
                  <span class="sr-only">{{ r.rating }} out of 5</span>
                </p>
                <p class="text">{{ r.text }}</p>
                <p class="foot">
                  <span class="author">{{ r.author }}</span>
                  <a [routerLink]="['/products', r.productId]" [attr.tabindex]="copy ? -1 : null">{{ r.productName }}</a>
                </p>
                @if (r.example) { <span class="tag">Example review</span> }
              </li>
            }
          }
        </ul>
      </div>
    }
  `,
  styles: `
    :host { display: grid; gap: var(--space-5); margin-inline: calc(50% - 50vw / var(--ui-zoom, 1)); overflow: hidden;
      mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent); }
    .row { overflow: hidden; }
    .track { display: flex; gap: var(--space-5); inline-size: max-content; margin: 0; padding: var(--space-2) 0; list-style: none;
      animation: drift var(--dur, 60s) linear infinite; }
    .row.reverse .track { animation-direction: reverse; }
    :host:hover .track, :host:focus-within .track { animation-play-state: paused; }
    @keyframes drift { to { transform: translateX(calc(-50% - var(--space-5) / 2)); } }
    :host-context([dir='rtl']) .track { animation-name: drift-rtl; }
    @keyframes drift-rtl { to { transform: translateX(calc(50% + var(--space-5) / 2)); } }
    .card { position: relative; display: grid; align-content: start; gap: var(--space-3); inline-size: 340px;
      padding: var(--space-6); border-radius: var(--radius-lg); background: var(--bg); box-shadow: var(--elev-card);
      transition: transform var(--motion-base) var(--ease-standard), box-shadow var(--motion-base) var(--ease-standard); }
    .card:hover { transform: translateY(-4px) rotate(-0.4deg); box-shadow: var(--elev-card-hover); }
    .quote { position: absolute; inset-block-start: -6px; inset-inline-end: var(--space-5); color: var(--accent); opacity: 0.18;
      font: 700 88px / 1 var(--font-display); pointer-events: none; }
    .stars { margin: 0; color: var(--accent); letter-spacing: 2px; }
    .off { color: var(--border); }
    .text { margin: 0; color: var(--fg); font-size: var(--text-base); line-height: 1.6; }
    .foot { display: grid; gap: 2px; margin: 0; font-size: var(--text-sm); }
    .author { color: var(--fg); font-weight: 600; font-family: var(--font-display); }
    .foot a { display: inline-flex; align-items: center; min-block-size: 32px; overflow: hidden; color: var(--muted);
      text-overflow: ellipsis; white-space: nowrap; }
    .foot a:hover { color: var(--accent); }
    .tag { justify-self: start; padding: 2px 10px; border-radius: var(--radius-pill); background: var(--surface-warm);
      color: var(--muted); font-size: var(--text-xs); font-weight: 600; }
    @media (max-width: 639px) { .card { inline-size: 280px; padding: var(--space-5); } }
    @media (prefers-reduced-motion: reduce) {
      :host { mask-image: none; }
      .row { overflow-x: auto; padding-inline: var(--space-5); }
      .track { animation: none; }
      .copy { display: none; }
      .card, .card:hover { transition: none; transform: none; }
    }
  `,
})
export class ReviewMarquee {
  readonly reviews = input.required<MarqueeReview[]>();
  /** Two rows when there are enough cards to fill them, one otherwise. */
  protected readonly rows = computed(() => {
    const all = this.reviews();
    if (all.length < 6) return [all];
    return [all.filter((_, i) => i % 2 === 0), all.filter((_, i) => i % 2 === 1)];
  });
}
