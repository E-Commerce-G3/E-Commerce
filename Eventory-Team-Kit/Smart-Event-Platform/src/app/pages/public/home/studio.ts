import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Product } from '../../../models/product';
import { Session } from '../../../shared/session';
import { Logo } from '../../../shared/logo/logo';
import { MoneyPipe } from '../../../shared/i18n/locale';
import { UiIcon, UiPhoto } from '../../../shared/ui';
import { CompanyPreview, type FeaturedCompany } from './company-preview';
import { StudioPlayer } from './studio-player';
import { paintStreet } from './watercolor';

interface StudioRecord {
  title: string;
  genre: string;
  color: string;
  video: string;
  start?: number;
}

@Component({
  selector: 'app-eventory-studio',
  host: { '(document:keydown.escape)': 'escape($event)' },
  imports: [RouterLink, Logo, MoneyPipe, UiIcon, UiPhoto, CompanyPreview],
  templateUrl: './studio.html',
  styleUrls: ['./studio-controls.css', './studio-street.css', './home-showroom.css', './studio-lighting.css', './studio-records.css'],
})
export class EventoryStudio {
  readonly featured = input.required<Product[]>();
  readonly companies = input.required<FeaturedCompany[]>();
  readonly state = input.required<'loading' | 'ready' | 'error'>();
  /** Open the entrance on first render (the `/` route); `/home` keeps it closed until asked. */
  readonly autoOpen = input(true);
  readonly retry = output<void>();
  private readonly destroyRef = inject(DestroyRef);

  protected readonly session = inject(Session);
  protected readonly records: StudioRecord[] = [
    { title: 'Merry-Go-Round of Life', genre: 'Waltz', color: '#f59467', video: '2pQKqQ9sG50' },
    { title: 'Interstellar', genre: 'Cornfield Chase', color: '#95c9fc', video: '7GlsxNI4LVI', start: 65 },
    { title: 'Fly Me to the Moon', genre: 'Jazz trio', color: '#c0dc91', video: 'lKcAgUyDPc0' },
    { title: 'The Godfather', genre: 'Love theme', color: '#e47385', video: 'Flb01Ni3p3M' },
    { title: 'My Way', genre: 'Piano', color: '#d7affd', video: 'wB-rw5Wg2X0' },
    { title: 'Irbid, Bride of the North', genre: 'Omar AlAbdallat', color: '#ffc755', video: 'RCnyVQVKXwA' },
  ];
  protected readonly current = signal<StudioRecord | null>(null);
  protected readonly playing = signal(false);
  protected readonly muted = signal(false);
  protected readonly failed = signal(false);

  protected readonly queued = signal<StudioRecord | null>(null);
  protected readonly overDeck = signal(false);
  private pickup?: { id: number; x: number; y: number; moved: boolean };

  protected lift(event: PointerEvent): void {
    if (!event.isPrimary || event.button !== 0) return;
    const button = event.currentTarget as HTMLElement;
    button.setPointerCapture(event.pointerId);
    this.pickup = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  }

  protected carry(event: PointerEvent, deck: HTMLElement): void {
    const start = this.pickup;
    if (!start || start.id !== event.pointerId) return;
    if (!start.moved && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 5) return;
    start.moved = true;
    const button = event.currentTarget as HTMLElement;
    const disc = button.querySelector<HTMLElement>('.vinyl')!;
    const bounds = button.getBoundingClientRect();
    const x = event.clientX - bounds.left - bounds.width / 2;
    const y = event.clientY - bounds.top - disc.offsetHeight / 2;
    disc.style.translate = x + 'px ' + y + 'px';
    button.classList.add('carrying');
    this.overDeck.set(this.onDeck(event, deck));
  }

  private onDeck(event: PointerEvent, deck: HTMLElement): boolean {
    const box = deck.getBoundingClientRect();
    return event.clientX >= box.left && event.clientX <= box.right &&
      event.clientY >= box.top && event.clientY <= box.bottom;
  }

  protected release(event: PointerEvent, deck: HTMLElement, record: StudioRecord): void {
    if (this.pickup?.id !== event.pointerId) return;
    const moved = this.pickup.moved;
    this.pickup = undefined;
    this.overDeck.set(false);
    const button = event.currentTarget as HTMLElement;
    button.classList.remove('carrying');
    button.querySelector<HTMLElement>('.vinyl')!.style.removeProperty('translate');
    if (event.type !== 'pointerup') return;
    if (!moved) this.queued.set(record);
    else if (this.onDeck(event, deck)) this.playRecord(record);
  }

  private readonly screen = viewChild.required<ElementRef<HTMLElement>>('screen');
  protected readonly buffering = signal(false);
  private readonly player = new StudioPlayer(state => {
    this.playing.set(state === 'playing');
    this.failed.set(state === 'error');
    this.buffering.set(state === 'loading');
  });

  protected toggleMute(): void {
    this.muted.update(value => !value);
    this.player.setMuted(this.muted());
  }

  protected stopMusic(): void {
    this.player.stop();
    this.current.set(null);
    this.queued.set(null);
  }

  protected useDeck(): void {
    const record = this.queued() ?? this.current();
    if (!record) return;
    if (this.queued() || this.failed()) this.playRecord(record);
    else this.player.toggle(this.playing());
  }

  private playRecord(record: StudioRecord): void {
    this.queued.set(null);
    this.current.set(record);
    void this.player.load(this.screen().nativeElement, record.video, record.start ?? 0);
  }

  open(): void {
    this.world().nativeElement.showModal();
  }

  private readonly world = viewChild.required<ElementRef<HTMLDialogElement>>('world');
  private readonly paper = viewChild.required<ElementRef<HTMLCanvasElement>>('paper');
  protected readonly ready = signal(false);
  protected readonly scene = signal<'street' | 'entering' | 'studio'>('street');
  protected readonly selected = signal<number | null>(null);
  protected readonly menu = signal(false);
  protected readonly destinations = [
    { label: 'Venues', link: '/venues', angle: -32, y: .52, image: '/images/venue.jpg' },
    { label: 'Equipment', link: '/products', angle: -12, y: .66, image: '/images/speaker.jpg' },
    { label: 'Sound & Lighting', link: 'sound', angle: 15, y: .66, image: '/images/speaker.jpg' },
    { label: 'Catering', link: '/catering', angle: 90, y: .58, image: '/images/catering.jpg' },
    { label: 'Companies', link: '/companies', angle: 1, y: .57, image: '/images/conference.jpg' },
    { label: 'Create an event', link: '/events/create', angle: -100, y: .54, image: '/images/hero.jpg' },
    { label: 'Request quotes', link: '/rfqs/new', angle: -77, y: .32, image: '/images/catalog-demo/conference-planning.jpg' },
    { label: 'Services', link: '/services', angle: 154, y: .44, image: '/images/service.jpg' },
  ];
  protected readonly focus = computed(() => this.destinations[this.selected() ?? -1]);
  // Four 90° views wrap around the camera in 2.5° strips.
  protected readonly panels = ['loft', 'catering', 'workshop', 'planning'].flatMap((name, side) =>
    Array.from({ length: 36 }, (_, i) => ({
      image: 'url(/images/eventory-' + name + '.webp)',
      angle: side * 90 + (i - 17.5) * 2.5,
      offset: i * 100 / 35,
    })),
  );
  // Each cable spans a side of a square inside the circular panorama.
  // Position the pendants on the same quadratic curve as the SVG wire.
  protected readonly pendants = Array.from({ length: 15 }, (_, i) => {
    const t = (i + .5) / 15;
    return { x: t * 100, drop: 76 * t * (1 - t), delay: -i * 1.37 };
  });

  // Angles and heights correspond to fixtures in the four wall images.
  protected readonly fixtures = [
    { angle: -14.5, y: .413 }, { angle: 17.8, y: .41 }, { angle: 3, y: .498 },
    { angle: 63.5, y: .35 }, { angle: 64.7, y: .33 }, { angle: 113.3, y: .33 },
    { angle: 143.8, y: .335 }, { angle: 250.4, y: .42 },
  ];

  protected lean(event?: PointerEvent): void {
    if (event && (event.pointerType !== 'mouse' || this.activePointer !== undefined || this.scene() !== 'studio')) return;
    const studio = this.world().nativeElement.querySelector<HTMLElement>('.studio')!;
    const x = event ? event.clientX / window.innerWidth - .5 : 0;
    const y = event ? event.clientY / window.innerHeight - .5 : 0;
    studio.style.setProperty('--lean', -x * 4 + 'cqh');
    studio.style.setProperty('--lift', -y * 1.6 + 'cqh');
  }

  protected readonly yaw = signal(0);
  protected readonly pitch = signal(0);
  protected readonly cameraAngle = computed(() => {
    const item = this.focus();
    return item ? this.nearestAngle(item.angle) : this.yaw();
  });
  protected readonly overDoor = signal(false);
  protected readonly dragging = signal(false);
  private pointerX = 0;
  private pointerY = 0;
  private dragged = false;
  private lastMove = 0;
  private velocity = 0;
  private activePointer?: number;
  private transition?: number;
  private stopPainting?: () => void;

  constructor() {
    afterNextRender(() => { if (this.autoOpen()) this.open(); });
    this.destroyRef.onDestroy(() => {
      this.player.stop();
      this.stopPainting?.();
      window.clearTimeout(this.transition);
    });
  }

  protected prepare(image: HTMLImageElement): void {
    this.stopPainting?.();
    this.stopPainting = paintStreet(this.paper().nativeElement, image);
    this.ready.set(true);
  }

  protected enter(): void {
    if (this.scene() !== 'street' || this.menu()) return;
    this.overDoor.set(false);
    this.activePointer = undefined;
    this.dragging.set(false);
    this.pitch.set(0);
    this.yaw.set(this.world().nativeElement.clientWidth < 700 ? -12 : 0);
    this.world().nativeElement.focus({ preventScroll: true });
    this.scene.set('entering');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.transition = window.setTimeout(() => this.scene.set('studio'), reduced ? 0 : 3200);
  }

  protected escape(event: Event): void {
    if (!this.world().nativeElement.open) return;
    event.preventDefault();
    this.back();
  }

  protected back(): void {
    this.world().nativeElement.focus({ preventScroll: true });
    if (this.menu() || this.focus()) {
      this.menu.set(false);
      this.selected.set(null);
    } else if (this.scene() === 'street') {
      this.world().nativeElement.close();
    } else {
      window.clearTimeout(this.transition);
      this.yaw.set(0);
      this.scene.set('street');
    }
  }

  private onDoor(event: PointerEvent): boolean {
    const rect = this.paper().nativeElement.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    return x > .26 && x < .42 && y > .59 && y < .84;
  }

  // Keep the rotation continuous when selecting a marker after several turns.
  private nearestAngle(angle: number): number {
    return angle + 360 * Math.round((this.yaw() - angle) / 360);
  }

  protected focusMarker(angle: number, event: FocusEvent): void {
    // Pointer focus can arrive after touch release. Only recenter for keyboard navigation.
    if (this.activePointer === undefined && (event.target as HTMLElement).matches(':focus-visible')) {
      this.yaw.set(this.nearestAngle(angle));
    }
  }

  protected turn(degrees: number): void {
    if (this.scene() !== 'studio' || this.focus() || this.menu()) return;
    this.yaw.update(angle => angle + degrees);
  }

  protected tilt(degrees: number): void {
    if (this.scene() !== 'studio' || this.focus() || this.menu()) return;
    // Keep the camera inside the vertical field covered by the panorama.
    this.pitch.update(angle => Math.max(-4, Math.min(4, angle + degrees)));
  }

  protected wheel(event: WheelEvent): void {
    if (this.menu() || this.focus() || event.ctrlKey) return;
    event.preventDefault();
    if (this.scene() === 'street' && event.deltaY > 0) this.enter();
    else this.turn((event.deltaX || event.deltaY) * .035);
  }

  protected startDrag(event: PointerEvent): void {
    if (!event.isPrimary || event.button !== 0) return;
    this.activePointer = event.pointerId;
    this.lastMove = event.timeStamp;
    this.velocity = 0;
    this.pointerX = event.clientX;
    this.pointerY = event.clientY;
    this.dragged = false;
    const target = event.target as HTMLElement;
    (target.closest('.spot') ?? target).setPointerCapture(event.pointerId);
  }

  protected drag(event: PointerEvent): void {
    if (this.scene() === 'street') {
      this.overDoor.set(this.onDoor(event));
    }
    if (event.pointerId !== this.activePointer) return;
    const distance = this.pointerX - event.clientX;
    // Keep the press position fixed until a deliberate drag starts.
    if (!this.dragging()) {
      const threshold = event.pointerType === 'touch' ? 10 : 6;
      if (Math.hypot(distance, this.pointerY - event.clientY) <= threshold) return;
      this.dragging.set(true);
    }
    if (this.scene() === 'studio') {
      const elapsed = Math.max(8, event.timeStamp - this.lastMove);
      this.velocity = distance / elapsed;
      this.lastMove = event.timeStamp;
      this.turn(distance * .14);
      this.tilt((event.clientY - this.pointerY) * .04);
    }
    this.pointerX = event.clientX;
    this.pointerY = event.clientY;
  }

  protected finishDrag(event: PointerEvent): void {
    if (event.pointerId !== this.activePointer) return;
    this.activePointer = undefined;
    this.dragged = this.dragging() || event.type === 'pointercancel';
    this.dragging.set(false);
    if (event.type === 'pointercancel') return;
    if (this.scene() === 'street') {
      if (!this.dragged && this.onDoor(event)) this.enter();
      return;
    }
    if (this.dragged && event.timeStamp - this.lastMove < 65 &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Let the camera's easing carry a quick flick a short distance beyond release.
      this.turn(Math.max(-12, Math.min(12, this.velocity * 6)));
    }
  }

  protected inspect(index: number, event: MouseEvent): void {
    if (event.detail && this.dragged) return;
    this.selected.set(index);
  }
}
