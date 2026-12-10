import { DestroyRef, inject, Injectable, signal } from '@angular/core';

type FaceApi = typeof import('@vladmandic/face-api');
export type FaceDescriptor = number[];

export const FACE_MATCH_SECONDS = 5;
const MATCH_DURATION = FACE_MATCH_SECONDS * 1000;
const MIN_MATCH_FRAMES = 5;
const MAX_FRAME_GAP = 2000;
const FACE_MATCH_DISTANCE = 0.5;
const DESCRIPTOR_LENGTH = 128;
const SAMPLES_PER_POSE = 3;
const POSES = [
  { hint: 'Look straight at the camera.', accepts: (yaw: number) => Math.abs(yaw) < 0.1 },
  { hint: 'Turn your head slightly to your right.', accepts: (yaw: number) => yaw > 0.12 },
  { hint: 'Turn your head slightly to your left.', accepts: (yaw: number) => yaw < -0.12 },
];
const STORAGE_PREFIX = 'eventory.camera-face-id.v1.';

export type FaceScanProgress = (message: string, progress: number) => void;

export class CameraFaceIdError extends Error {}

/**
 * Opens a camera for the scan. The front camera at 640×480 is preferred; when the browser reports no device for that
 * request (NotFoundError / OverconstrainedError, seen on some Windows browsers and when a saved camera choice no longer
 * exists), it falls back to any camera, then to each camera the browser lists, before giving up.
 */
async function openCamera(): Promise<MediaStream> {
  const media = navigator.mediaDevices;
  const retryable = (error: unknown) => ['NotFoundError', 'OverconstrainedError'].includes((error as DOMException)?.name);
  try {
    return await media.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } });
  } catch (error) {
    if (!retryable(error)) throw error;
    let last = error;
    try {
      return await media.getUserMedia({ audio: false, video: true });
    } catch (anyCamera) {
      if (!retryable(anyCamera)) throw anyCamera;
      last = anyCamera;
    }
    const cameras = (await media.enumerateDevices().catch(() => [])).filter((d) => d.kind === 'videoinput' && d.deviceId);
    for (const camera of cameras) {
      try {
        return await media.getUserMedia({ audio: false, video: { deviceId: { exact: camera.deviceId } } });
      } catch (byId) {
        if (!retryable(byId)) throw byId;
        last = byId;
      }
    }
    throw last;
  }
}

export function cameraFaceIdUnavailableReason(): string | null {
  if (globalThis.isSecureContext !== true) return 'Open Eventory over HTTPS or localhost to use the camera.';
  if (typeof navigator.mediaDevices?.getUserMedia !== 'function') {
    return 'Camera access is unavailable in this browser. Try a browser with webcam support.';
  }
  return null;
}

function validDescriptor(value: unknown): value is FaceDescriptor {
  return Array.isArray(value) && value.length === DESCRIPTOR_LENGTH && value.every(Number.isFinite);
}

function validEnrollment(value: unknown): value is FaceDescriptor[] {
  return Array.isArray(value) && value.length === POSES.length * SAMPLES_PER_POSE && value.every(validDescriptor);
}

export function matchesFace(sample: FaceDescriptor, reference: FaceDescriptor[]): boolean {
  return validDescriptor(sample) && reference.some((known) => validDescriptor(known) &&
    known.reduce((sum, value, index) => sum + (value - sample[index]) ** 2, 0) <= FACE_MATCH_DISTANCE ** 2);
}

/** Requires successive matches from fresh video frames across the full scan interval. */
export class FaceMatchProgress {
  private first = 0;
  private last = 0;
  private frames = 0;

  update(matched: boolean, now: number): { elapsed: number; complete: boolean } {
    if (!matched || now - this.last > MAX_FRAME_GAP) this.frames = 0;
    if (!matched) return { elapsed: 0, complete: false };
    if (this.frames === 0) this.first = now;
    this.last = now;
    this.frames++;
    const elapsed = Math.min(now - this.first, MATCH_DURATION);
    return { elapsed, complete: elapsed === MATCH_DURATION && this.frames >= MIN_MATCH_FRAMES };
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

@Injectable({ providedIn: 'root' })
export class CameraFaceId {
  private readonly revision = signal(0);
  private models?: Promise<FaceApi>;

  constructor() {
    if (typeof window === 'undefined') return;
    const changed = (event: StorageEvent) => {
      if (event.key === null || event.key.startsWith(STORAGE_PREFIX)) this.invalidate();
    };
    window.addEventListener('storage', changed);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', changed));
  }

  enrollment(uid: string): string | null {
    const raw = this.read('face', uid);
    return raw && this.descriptors(raw) ? raw : null;
  }

  descriptors(enrollment: string): FaceDescriptor[] | null {
    try {
      const value: unknown = JSON.parse(enrollment);
      return validEnrollment(value) ? value : null;
    } catch {
      return null;
    }
  }

  save(uid: string, descriptors: FaceDescriptor[]): void {
    if (!validEnrollment(descriptors)) throw new CameraFaceIdError('The face scan was incomplete. Try again.');
    this.write('face', uid, JSON.stringify(descriptors));
  }

  remove(uid: string): void {
    this.write('face', uid, null);
  }

  lockId(uid: string): string | null {
    return this.read('lock', uid);
  }

  lock(uid: string): void {
    this.write('lock', uid, crypto.randomUUID());
  }

  clearLock(uid: string): void {
    if (this.lockId(uid)) this.write('lock', uid, null);
  }

  setupRequested(uid: string): boolean {
    return this.read('setup', uid) === '1';
  }

  setSetupRequested(uid: string, requested: boolean): void {
    this.write('setup', uid, requested ? '1' : null);
  }

  async enroll(video: HTMLVideoElement, progress: FaceScanProgress, signal: AbortSignal): Promise<FaceDescriptor[]> {
    const samples: FaceDescriptor[] = [];
    const scan = this.frames(video, 60_000, progress, signal);
    for await (const face of scan) {
      const pose = POSES[Math.floor(samples.length / SAMPLES_PER_POSE)];
      const hint = face ? pose.hint : 'Keep one face in view and use good lighting.';
      if (face && pose.accepts(face.yaw)) {
        samples.push(face.descriptor);
        if (samples.length === POSES.length * SAMPLES_PER_POSE) return samples;
      }
      progress(hint, samples.length / (POSES.length * SAMPLES_PER_POSE));
    }
    throw new CameraFaceIdError('Face ID setup timed out. Try again in better lighting.');
  }

  async verify(video: HTMLVideoElement, reference: FaceDescriptor[], progress: FaceScanProgress,
    signal: AbortSignal): Promise<boolean> {
    const match = new FaceMatchProgress();
    const mismatch = new FaceMatchProgress();
    const scan = this.frames(video, 30_000, progress, signal);
    for await (const face of scan) {
      const matched = !!face && matchesFace(face.descriptor, reference);
      const now = performance.now();
      const { elapsed, complete } = match.update(matched, now);
      if (complete) return true;
      if (mismatch.update(!!face && !matched, now).complete) return false;
      const remaining = Math.max(1, Math.ceil((MATCH_DURATION - elapsed) / 1000));
      const hint = matched ? `Hold still for ${remaining} ${remaining === 1 ? 'second' : 'seconds'}.`
        : face ? 'Face did not match. Look straight at the camera.'
        : 'Keep one face in view and use good lighting.';
      progress(hint, elapsed / MATCH_DURATION);
    }
    return false;
  }

  private read(kind: string, uid: string): string | null {
    this.revision();
    try {
      return localStorage.getItem(`${STORAGE_PREFIX}${kind}.${uid}`);
    } catch {
      return null;
    }
  }

  private write(kind: string, uid: string, value: string | null): void {
    const key = `${STORAGE_PREFIX}${kind}.${uid}`;
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      throw new CameraFaceIdError('Face ID needs browser storage. Check your browser settings.');
    }
    this.invalidate();
  }

  private invalidate(): void {
    this.revision.update((value) => value + 1);
  }

  private load(): Promise<FaceApi> {
    this.models ??= (async () => {
      const api = await import('@vladmandic/face-api');
      // The browser bundle includes TensorFlow's backend API, which the package types omit.
      const tf = api.tf as unknown as { setBackend(name: string): Promise<boolean>; ready(): Promise<void> };
      if (!await tf.setBackend('webgl').catch(() => false)) await tf.setBackend('cpu');
      await tf.ready();
      const base = new URL('models/face', document.baseURI).href;
      await Promise.all([
        api.nets.tinyFaceDetector.loadFromUri(base),
        api.nets.faceLandmark68TinyNet.loadFromUri(base),
        api.nets.faceRecognitionNet.loadFromUri(base),
      ]);
      return api;
    })().catch((cause: unknown) => {
      this.models = undefined;
      throw new CameraFaceIdError('Couldn’t load the Face ID models. Reload Eventory and try again.', { cause });
    });
    return this.models;
  }

  private async *frames(video: HTMLVideoElement, duration: number, progress: FaceScanProgress,
    signal: AbortSignal) {
    const unavailable = cameraFaceIdUnavailableReason();
    if (unavailable) throw new CameraFaceIdError(unavailable);
    progress('Loading the Face ID models…', 0);
    const api = await this.load();
    signal.throwIfAborted();
    progress('Allow camera access to start the scan.', 0);
    let stream: MediaStream;
    try {
      stream = await openCamera();
    } catch (error) {
      signal.throwIfAborted();
      const name = (error as DOMException).name;
      console.warn('[Face ID] camera request failed:', name, (error as DOMException).message);
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        throw new CameraFaceIdError('Camera access was blocked. Allow the camera for this site in your browser and try again.');
      }
      if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        throw new CameraFaceIdError(
          'Your browser didn’t find a camera. Check that this browser may use your camera (its site settings for Eventory), or open Eventory in Chrome or Edge.',
        );
      }
      throw new CameraFaceIdError('Couldn’t start the camera. Close other apps using it and try again.');
    }

    const stop = () => {
      stream.getTracks().forEach((track) => track.stop());
      if (video.srcObject === stream) video.srcObject = null;
    };
    signal.addEventListener('abort', stop, { once: true });
    try {
      signal.throwIfAborted();
      video.srcObject = stream;
      await video.play();
      progress('Position your face in the center of the frame.', 0);
      const options = new api.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.4 });
      const end = performance.now() + duration;
      let frameTime = -1;
      while (!signal.aborted && performance.now() < end) {
        if (!document.hidden && video.readyState >= 2 && video.currentTime !== frameTime) {
          frameTime = video.currentTime;
          const faces = await api.detectAllFaces(video, options).withFaceLandmarks(true).withFaceDescriptors();
          signal.throwIfAborted();
          if (document.hidden || faces.length !== 1) {
            yield null;
          } else {
            const face = faces[0];
            const landmarks = face.landmarks.positions;
            const left = landmarks[0].x;
            const right = landmarks[16].x;
            const yaw = ((left + right) / 2 - landmarks[30].x) / Math.max(1, right - left);
            yield { yaw, descriptor: Array.from(face.descriptor) };
          }
        } else {
          yield null;
        }
        await delay(300);
      }
      signal.throwIfAborted();
    } finally {
      signal.removeEventListener('abort', stop);
      stop();
    }
  }
}
