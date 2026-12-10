// Home motion (2026-12-10): scroll reveal and the numbers count-up. Both leave the content as it is when motion is
// reduced, IntersectionObserver is missing, or the element is already on screen at load: nothing is ever hidden
// before a script has decided to animate it. The styles are in home-motion.css.
import { DestroyRef, Directive, ElementRef, afterNextRender, effect, inject, input } from '@angular/core';

function motionAllowed(): boolean {
  return typeof IntersectionObserver !== 'undefined' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Fades and lifts a block (and its grid items, one after another) as it scrolls into view. */
@Directive({ selector: '[reveal]' })
export class Reveal {
  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (!motionAllowed() || el.getBoundingClientRect().top < innerHeight * 0.92) return;
      el.classList.add('rv');
      const io = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          el.classList.add('rv-in');
          io.disconnect();
        },
        { rootMargin: '0px 0px -12% 0px' },
      );
      io.observe(el);
      destroyRef.onDestroy(() => io.disconnect());
    });
  }
}

/** Counts a figure up from zero the first time it scrolls into view. The final figure is in the DOM from the start. */
@Directive({ selector: '[countUp]' })
export class CountUp {
  readonly countUp = input.required<number>();
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private frame = 0;
  private done = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    effect(() => {
      const value = this.countUp();
      if (this.done || !this.frame) this.el.textContent = String(value);
    });
    afterNextRender(() => {
      if (!motionAllowed()) return void (this.done = true);
      const io = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        this.run();
      }, { threshold: 0.6 });
      io.observe(this.el);
      destroyRef.onDestroy(() => {
        io.disconnect();
        cancelAnimationFrame(this.frame);
      });
    });
  }

  private run(): void {
    const start = performance.now();
    const duration = 1400;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      this.el.textContent = String(Math.round(this.countUp() * eased));
      if (t < 1) this.frame = requestAnimationFrame(tick);
      else this.done = true;
    };
    this.frame = requestAnimationFrame(tick);
  }
}
