// The one Angular entry point to the Eventory AI server (server/, `npm run dev`).
// The browser never sees the AI key: it only calls /api/ai/<feature>, which the dev proxy
// (proxy.conf.json) forwards to the server. Feature methods live in ai-api.a.ts (Agent A)
// and ai-api.b.ts (Agent B); both use `call()` below.
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError, timeout } from 'rxjs';

export type AiCardAction =
  | { type: 'open'; label: string; link: string }
  | { type: 'addToCart'; label: string; productId: string; quantity: number }
  | { type: 'rent'; label: string; productId: string; quantity: number; startDate: string; endDate: string };

/** One catalog item (or info block) the AI shows, with the actions it ends in. */
export interface AiCard {
  kind: 'product' | 'service' | 'venue' | 'catering' | 'package' | 'company' | 'info';
  id: string;
  title: string;
  subtitle?: string;
  image?: string;
  price?: string;
  badges?: string[];
  details?: string[];
  actions: AiCardAction[];
}

export interface AiChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiChatReply {
  reply: string;
  cards: AiCard[];
  suggestions: string[];
}

/** Error with a message that is safe to show to the user. */
export class AiError extends Error {}

@Injectable({ providedIn: 'root' })
export class AiApi {
  private readonly http = inject(HttpClient);

  /** POST /api/ai/<feature>. Errors become an AiError with a readable message. */
  call<T>(feature: string, body: object, timeoutMs = 180_000): Observable<T> {
    return this.http.post<T>(`/api/ai/${feature}`, body).pipe(
      timeout(timeoutMs),
      catchError((error: unknown) => throwError(() => new AiError(aiErrorMessage(error)))),
    );
  }
}

export function aiErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const serverMessage = typeof error.error?.error === 'string' ? error.error.error : '';
    if (serverMessage && error.status !== 404) return serverMessage;
    if (error.status === 0 || error.status === 404 || error.status === 502 || error.status === 504) {
      return 'The AI server is not running. Start the app with "npm run dev" to use AI features.';
    }
  }
  if (error instanceof Error && error.name === 'TimeoutError') {
    return 'The AI took too long to answer. Try again.';
  }
  return 'The AI request failed. Try again.';
}

/**
 * Reads an image file as a base64 data URL, scaled down so its longest side is at most `maxSide`
 * pixels (keeps uploads small). Rejects non-images and files over 15 MB.
 */
export async function imageFileToDataUrl(file: File, maxSide = 1600): Promise<string> {
  if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) {
    throw new AiError('Choose a PNG, JPG, WebP or GIF image.');
  }
  if (file.size > 15 * 1024 * 1024) throw new AiError('The image is too large. Use one under 15 MB.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}
