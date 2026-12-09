import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';
import { UiIcon } from './icon';

/** An image with a designed fallback: never a blank grey box. */
@Component({
  selector: 'ui-photo',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'ui-photo',
    '[class.rounded]': 'rounded()',
    '[style.aspect-ratio]': "ratio() === 'auto' ? null : ratio()",
    '[class.fill]': "ratio() === 'auto'",
  },
  template: `
    @if (resolved() && !failed()) {
      <img [src]="resolved()" [alt]="alt()" [attr.loading]="eager() ? 'eager' : 'lazy'" (error)="failed.set(true)" />
    } @else {
      <div class="fallback" role="img" [attr.aria-label]="alt() || label() || 'No photo'">
        <span class="initial">{{ initial() }}</span>
        <span class="hint"><ui-icon name="photo" [size]="16" /> No photo yet</span>
      </div>
    }
  `,
  styles: [`
    :host { position: relative; display: block; inline-size: 100%; overflow: hidden; background: var(--surface-warm); }
    :host(.fill) { block-size: 100%; }
    :host(.rounded) { border-radius: var(--radius-md); }
    img { display: block; inline-size: 100%; block-size: 100%; object-fit: cover; }
    .fallback {
      display: grid; place-content: center; justify-items: center; gap: var(--space-2);
      inline-size: 100%; block-size: 100%;
      background:
        radial-gradient(120% 90% at 20% 10%, color-mix(in oklab, var(--accent), white 88%), transparent 60%),
        radial-gradient(120% 90% at 90% 100%, color-mix(in oklab, var(--fg), white 92%), transparent 60%),
        var(--surface-warm);
      color: var(--muted);
    }
    .initial {
      display: grid; place-items: center; inline-size: 56px; block-size: 56px; border-radius: var(--radius-pill);
      background: var(--bg); box-shadow: var(--elev-ring); color: var(--fg);
      font-size: var(--text-xl); font-weight: 700; letter-spacing: var(--tracking-display);
    }
    .hint { display: inline-flex; align-items: center; gap: 6px; font-size: var(--text-xs); }
  `],
})
export class UiPhoto {
  readonly src = input<string | null | undefined>(null);
  readonly alt = input('');
  readonly label = input('');
  readonly ratio = input('4/3');
  readonly rounded = input(true);
  readonly eager = input(false);
  protected readonly failed = signal(false);
  /** Saved data can hold a dev-server address (e.g. http://localhost:4200/images/chair.jpg); serve the app's own image from this origin instead. */
  protected readonly resolved = computed(() => {
    const src = this.src();
    const local = src?.match(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/images\/[^?#]+)$/i);
    return local ? local[1] : src;
  });
  protected readonly initial = computed(() => (this.label() || this.alt() || 'E').trim().charAt(0).toUpperCase());

  constructor() {
    effect(() => {
      this.src();
      this.failed.set(false);
    });
  }
}
