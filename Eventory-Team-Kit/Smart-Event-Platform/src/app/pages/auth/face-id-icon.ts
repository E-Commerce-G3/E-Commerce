import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Face ID glyph (scan corners around a face) for the camera unlock UI. Decorative: labels sit next to it. */
@Component({
  selector: 'app-face-id-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[style.--s.px]': 'size()' },
  template: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 8V5.5A2.5 2.5 0 0 1 5.5 3H8M16 3h2.5A2.5 2.5 0 0 1 21 5.5V8M21 16v2.5a2.5 2.5 0 0 1-2.5 2.5H16M8 21H5.5A2.5 2.5 0 0 1 3 18.5V16" />
      <path d="M9 9.5v1M15 9.5v1M12 9.5v3.5h-1M9.5 15.5a3.5 3.5 0 0 0 5 0" />
    </svg>
  `,
  styles: `
    :host { display: inline-grid; flex: none; inline-size: var(--s, 20px); block-size: var(--s, 20px); }
    svg { inline-size: 100%; block-size: 100%; }
  `,
})
export class FaceIdIcon {
  readonly size = input(20);
}
