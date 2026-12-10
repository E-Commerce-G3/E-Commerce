import { Component, input } from '@angular/core';

/**
 * Eventory logo (owner: Ghaith, P2). The "o" is a confetti ring.
 * Inline SVG so it uses the app font (Inter) and token colours.
 * Standalone files for favicons and documents: public/brand/.
 *
 *   <app-logo />               wordmark, 28px tall
 *   <app-logo variant="mark" /> square icon
 */
@Component({
  selector: 'app-logo',
  styles: `
    :host { display: inline-flex; color: var(--logo-color, var(--fg)); }
    /* The wordmark's letters are placed by x position, so it is always drawn left to right (also in Arabic). */
    svg { display: block; block-size: var(--logo-size, 28px); inline-size: auto; direction: ltr; }
    /* Override on coloured backgrounds: --logo-color, --logo-ring, --logo-tile, --logo-mark-ring. */
    .ring { stroke: var(--logo-ring, var(--accent)); }
    .tile { fill: var(--logo-tile, var(--accent)); }
    .mark-ring { stroke: var(--logo-mark-ring, var(--accent-on)); }
  `,
  template: `
    @if (variant() === 'mark') {
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect class="tile" width="64" height="64" rx="16" />
        <circle class="mark-ring" cx="32" cy="32" r="16" fill="none" stroke-width="7"
                stroke-linecap="round" stroke-dasharray="0 12.57" />
      </svg>
    } @else {
      <!-- Positions measured from Inter 500 at 100px: "event" is 265.3 wide, the "o" ink spans x 269–321 and
           y -56–2, "ry" starts at 324.8 (kerned "evento"). textLength keeps the spacing if a fallback font draws. -->
      <svg viewBox="0 -70 426 94" aria-hidden="true">
        <g font-family="Inter, -apple-system, system-ui, Helvetica Neue, sans-serif" font-weight="500" font-size="100" fill="currentColor">
          <text x="0" y="0" textLength="265.3" lengthAdjust="spacingAndGlyphs">event</text>
          <text x="324.8" y="0" textLength="97.8" lengthAdjust="spacingAndGlyphs">ry</text>
        </g>
        <circle class="ring" cx="295.3" cy="-27" r="22.5" fill="none" stroke-width="11"
                stroke-linecap="round" stroke-dasharray="0 17.67" />
      </svg>
    }
    <span class="sr-only">Eventory</span>
  `,
})
export class Logo {
  readonly variant = input<'wordmark' | 'mark'>('wordmark');
}
