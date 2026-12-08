import { Directive, ElementRef, OnDestroy, afterNextRender, computed, inject, input } from '@angular/core';

// Saif's pages: fades an element up when it first scrolls into view. Styles are in saif-ui.css.
// Pass a list index (`[appReveal]="$index"`) to stagger items in a row.
@Directive({
  selector: '[appReveal]',
  host: { class: 'reveal', '[style.--reveal-delay]': 'delay()' },
})
export class Reveal implements OnDestroy {
  readonly appReveal = input<number | string>(0);
  protected readonly delay = computed(() => `${Math.min(Number(this.appReveal()) || 0, 6) * 80}ms`);
  private readonly el: HTMLElement = inject(ElementRef).nativeElement;
  private observer?: IntersectionObserver;

  constructor() {
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') {
        this.el.classList.add('shown');
        return;
      }
      this.observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          this.el.classList.add('shown');
          this.observer?.disconnect();
        },
        { threshold: 0.12 },
      );
      this.observer.observe(this.el);
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
