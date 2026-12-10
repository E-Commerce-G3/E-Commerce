import { AfterViewInit, Component, inject, input, NgZone, OnDestroy, output, signal, viewChild, ElementRef } from '@angular/core';
import { AuthService, type SessionAccess } from '../../services/auth';
import { CameraFaceId, CameraFaceIdError, FACE_MATCH_SECONDS } from '../../services/camera-face-id';
import { friendlyAuthError } from './auth-helpers';

@Component({
  selector: 'app-face-capture',
  styleUrl: './auth-form.css',
  template: `
    <dialog #dialog aria-labelledby="face-capture-heading" (cancel)="$event.preventDefault(); cancel()">
      <div class="capture-content">
        <header>
          <h2 id="face-capture-heading">{{ mode() === 'enroll' ? 'Set up Face ID' : 'Log in with Face ID' }}</h2>
          @if (mode() === 'verify') {
            <p class="auth-subtitle">Look at the camera for {{ matchSeconds }} seconds.</p>
          }
        </header>
        <div class="camera-frame">
          <video #preview muted playsinline aria-label="Camera preview"></video>
          <span class="face-guide" aria-hidden="true"></span>
        </div>
        <progress [value]="progress()" max="1" [attr.aria-label]="mode() === 'enroll' ? 'Face ID setup progress' : 'Face match progress'"></progress>
        <p class="capture-status" role="status">{{ message() }}</p>
        @if (error()) {
          <p class="banner banner-error" role="alert">{{ error() }}</p>
        }
        <p class="field-hint">
          Your scan stays in this browser. Face ID unlocks a remembered session on this device.
          A photo or video can pass the camera check.
        </p>
        <div class="actions">
          <button type="button" class="button button-outline" (click)="cancel()" autofocus>Cancel</button>
          @if (error()) {
            <button type="button" class="button button-primary" (click)="start()">Retry</button>
          }
        </div>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      box-sizing: border-box;
      inline-size: min(30rem, calc(100% - 2rem));
      max-block-size: calc(100% - 2rem);
      border: 1px solid var(--c-border);
      border-radius: var(--radius);
      padding: var(--space-6);
      background: var(--c-surface);
      color: var(--c-text);
      box-shadow: var(--elev-raised);
    }
    dialog::backdrop { background: color-mix(in srgb, var(--c-text), transparent 38%); }
    .capture-content { display: grid; gap: var(--space-3); }
    h2 { margin: 0; font-size: var(--text-xl); line-height: 1.2; }
    .capture-content header p { margin-block-start: var(--space-1); font-size: var(--text-sm); }
    .camera-frame {
      position: relative;
      display: grid;
      place-items: center;
      overflow: hidden;
      border: 1px solid var(--c-border);
      border-radius: var(--radius-sm);
      background: var(--surface-warm);
    }
    video {
      display: block;
      inline-size: 100%;
      aspect-ratio: 4 / 3;
      max-block-size: 35vh;
      object-fit: contain;
      transform: scaleX(-1);
    }
    .face-guide {
      position: absolute;
      block-size: 68%;
      max-inline-size: 52%;
      aspect-ratio: 3 / 4;
      border: 2px solid color-mix(in srgb, var(--bg), transparent 24%);
      border-radius: 50%;
      outline: 1px solid color-mix(in srgb, var(--c-text), transparent 66%);
      pointer-events: none;
    }
    progress { inline-size: 100%; block-size: 8px; accent-color: var(--c-accent); }
    .capture-status { margin: 0; font-size: var(--text-sm); font-weight: 600; }
    .capture-status:empty { display: none; }
    .actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: var(--space-2); }
    .actions .button { inline-size: auto; }
    @media (max-width: 480px) {
      dialog { padding: var(--space-4); }
      .actions .button { flex: 1; }
    }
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
