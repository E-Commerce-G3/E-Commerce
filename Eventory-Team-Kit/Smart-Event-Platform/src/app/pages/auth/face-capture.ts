import { AfterViewInit, Component, computed, inject, input, NgZone, OnDestroy, output, signal, viewChild, ElementRef } from '@angular/core';
import { AuthService, type SessionAccess } from '../../services/auth';
import { CameraFaceId, CameraFaceIdError, FACE_MATCH_SECONDS } from '../../services/camera-face-id';
import { UiIcon } from '../../shared/ui';
import { friendlyAuthError } from './auth-helpers';
import { FaceIdIcon } from './face-id-icon';

// Camera Face ID dialog (Ahmad, 2026-12-10). Redesigned to the Eventory theme on 2026-12-10: a navy camera frame
// with a round viewfinder, a crimson progress ring around the face (role=progressbar) and a scan sweep while it works.
@Component({
  selector: 'app-face-capture',
  imports: [FaceIdIcon, UiIcon],
  styleUrl: './auth-form.css',
  template: `
    <dialog #dialog aria-labelledby="face-capture-heading" aria-describedby="face-capture-sub" (cancel)="$event.preventDefault(); cancel()">
      <div class="capture-content">
        <header>
          <span class="badge"><app-face-id-icon [size]="26" /></span>
          <h2 id="face-capture-heading">{{ mode() === 'enroll' ? 'Set up Face ID' : 'Log in with Face ID' }}</h2>
          <p id="face-capture-sub" class="auth-subtitle">
            {{ mode() === 'enroll' ? 'Center your face in the circle and hold still while we take a few readings.' : 'Look at the camera for ' + matchSeconds + ' seconds.' }}
          </p>
        </header>

        <div class="viewfinder" [class.working]="!error() && progress() < 1" [class.done]="!error() && progress() >= 1" [class.failed]="!!error()">
          <div class="lens">
            <video #preview muted playsinline aria-label="Camera preview"></video>
            <span class="sweep" aria-hidden="true"></span>
          </div>
          <svg class="ring" viewBox="0 0 100 100" role="progressbar" aria-valuemin="0" aria-valuemax="100"
            [attr.aria-valuenow]="percent()" [attr.aria-label]="mode() === 'enroll' ? 'Face ID setup progress' : 'Face match progress'">
            <circle class="track" cx="50" cy="50" r="47" />
            <circle class="arc" cx="50" cy="50" r="47" pathLength="100" [style.stroke-dashoffset]="100 - percent()" />
          </svg>
          @if (!error() && progress() >= 1) {
            <span class="tick" aria-hidden="true"><ui-icon name="check" [size]="22" /></span>
          }
        </div>

        <p class="capture-status" role="status">{{ message() }}</p>
        @if (error()) {
          <p class="banner banner-error" role="alert">{{ error() }}</p>
        }
        <p class="privacy">
          <ui-icon name="shield" [size]="16" />
          <span>Your scan stays in this browser and unlocks a remembered session on this device only. A photo or video can pass the camera check.</span>
        </p>
        <div class="actions">
          <button type="button" class="button button-outline" (click)="cancel()" autofocus>Cancel</button>
          @if (error()) {
            <button type="button" class="button button-primary" (click)="start()">Try again</button>
          }
        </div>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      box-sizing: border-box; inline-size: min(28rem, calc(100% - 2rem)); max-block-size: calc(100% - 2rem);
      border: 0; border-radius: var(--radius-lg); padding: var(--space-8) var(--space-6) var(--space-6);
      background: var(--bg); color: var(--fg); box-shadow: 0 30px 80px rgba(5, 25, 34, 0.45);
      animation: pop 0.35s cubic-bezier(0.16, 1, 0.3, 1);
    }
    dialog::backdrop { background: color-mix(in oklab, var(--brand-navy), transparent 25%); backdrop-filter: blur(6px); }
    @keyframes pop { from { opacity: 0; transform: translateY(16px) scale(0.97); } }
    .capture-content { display: grid; justify-items: center; gap: var(--space-4); text-align: center; }
    header { display: grid; justify-items: center; gap: var(--space-2); }
    .badge {
      display: grid; place-items: center; inline-size: 52px; block-size: 52px; margin-block-end: var(--space-1);
      border-radius: 50%; background: var(--brand-navy); color: var(--brand-crimson-light);
    }
    h2 { margin: 0; font-family: var(--font-display); font-size: var(--text-xl); font-weight: 700; line-height: 1.2; }
    header .auth-subtitle { max-inline-size: 32ch; margin: 0; font-size: var(--text-sm); }

    /* Navy frame, round lens, progress ring drawn on top. */
    .viewfinder {
      position: relative; display: grid; place-items: center; inline-size: min(100%, 280px); aspect-ratio: 1;
      border-radius: var(--radius-lg); background: radial-gradient(circle at 50% 40%, color-mix(in oklab, var(--brand-navy), #fff 10%), var(--brand-navy) 70%);
    }
    .lens { position: relative; inline-size: 78%; aspect-ratio: 1; overflow: hidden; border-radius: 50%; background: rgba(255, 255, 255, 0.06); }
    video { display: block; inline-size: 100%; block-size: 100%; object-fit: cover; transform: scaleX(-1); }
    .sweep {
      position: absolute; inset-inline: 0; inset-block-start: 0; block-size: 30%; opacity: 0;
      background: linear-gradient(to bottom, transparent, color-mix(in oklab, var(--brand-crimson-light), transparent 55%), transparent);
    }
    .working .sweep { opacity: 1; animation: sweep 2.2s ease-in-out infinite; }
    @keyframes sweep { 0% { transform: translateY(-100%); } 100% { transform: translateY(340%); } }
    .ring { position: absolute; inset: 5%; inline-size: 90%; block-size: 90%; transform: rotate(-90deg); overflow: visible; }
    .ring circle { fill: none; stroke-width: 2.4; }
    .track { stroke: rgba(255, 255, 255, 0.16); }
    .arc { stroke: var(--brand-crimson-light); stroke-linecap: round; stroke-dasharray: 100; transition: stroke-dashoffset 0.3s ease, stroke 0.3s ease; }
    .done .arc { stroke: #5dd27a; }
    .failed .arc { stroke: rgba(255, 255, 255, 0.3); }
    .tick {
      position: absolute; inset-block-end: 9%; display: grid; place-items: center; inline-size: 40px; block-size: 40px;
      border-radius: 50%; background: #2f9e4a; color: #fff; box-shadow: 0 0 0 4px var(--brand-navy); animation: pop 0.35s ease;
    }
    .capture-status { min-block-size: 1.4em; margin: 0; font-size: var(--text-sm); font-weight: 600; }
    .banner { inline-size: 100%; text-align: start; }
    .privacy {
      display: flex; align-items: flex-start; gap: var(--space-2); margin: 0; padding: var(--space-3) var(--space-4);
      border-radius: var(--radius-md); background: var(--surface-warm); color: var(--muted); font-size: var(--text-xs); line-height: 1.5; text-align: start;
    }
    .privacy ui-icon { flex: none; margin-block-start: 1px; color: var(--fg); }
    .actions { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-3); inline-size: 100%; }
    .actions .button { flex: 1; border-radius: var(--radius-pill); }
    @media (max-width: 480px) { dialog { padding: var(--space-6) var(--space-4) var(--space-4); } }
    @media (prefers-reduced-motion: reduce) { dialog, .tick, .working .sweep { animation: none; } .arc { transition: none; } }
  `,
})
export class FaceCapture implements AfterViewInit, OnDestroy {
  readonly mode = input.required<'enroll' | 'verify'>();
  readonly completed = output<SessionAccess | null>();
  readonly cancelled = output<void>();

  private readonly auth = inject(AuthService);
  private readonly faceId = inject(CameraFaceId);
  private readonly zone = inject(NgZone);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly preview = viewChild.required<ElementRef<HTMLVideoElement>>('preview');
  private operation?: AbortController;

  protected readonly matchSeconds = FACE_MATCH_SECONDS;
  protected readonly progress = signal(0);
  protected readonly percent = computed(() => Math.round(Math.max(0, Math.min(1, this.progress())) * 100));
  protected readonly message = signal('Preparing Face ID…');
  protected readonly error = signal('');

  ngAfterViewInit(): void {
    this.dialog().nativeElement.showModal();
    this.start();
  }

  ngOnDestroy(): void {
    this.operation?.abort();
  }

  protected cancel(): void {
    this.operation?.abort();
    this.cancelled.emit();
  }

  protected start(): void {
    this.operation?.abort();
    const operation = new AbortController();
    this.operation = operation;
    this.progress.set(0);
    this.message.set('Preparing Face ID…');
    this.error.set('');
    void this.zone.runOutsideAngular(() => this.capture(operation.signal));
  }

  private async capture(signal: AbortSignal): Promise<void> {
    const video = this.preview().nativeElement;
    const report = (message: string, progress: number) => {
      if (signal.aborted) return;
      this.zone.run(() => {
        this.progress.set(progress);
        this.message.set(message);
      });
    };
    try {
      let access: SessionAccess | null = null;
      if (this.mode() === 'enroll') {
        await this.auth.enrollFaceId(() => this.faceId.enroll(video, report, signal), signal);
      } else {
        access = await this.auth.unlockWithFaceId(async (reference) => {
          const matched = await this.faceId.verify(video, reference, report, signal);
          if (matched) report('Face matched. Checking your account…', 1);
          return matched;
        }, signal);
      }
      if (!signal.aborted) this.zone.run(() => this.completed.emit(access));
    } catch (error) {
      if (signal.aborted) return;
      this.zone.run(() => {
        this.message.set('');
        this.error.set(error instanceof CameraFaceIdError ? error.message : friendlyAuthError(error));
      });
    }
  }
}
