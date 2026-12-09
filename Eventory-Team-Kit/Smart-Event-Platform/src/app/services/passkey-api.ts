import { Injectable } from '@angular/core';
import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
  WebAuthnAbortService,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';

interface Options<T> {
  requestId: string;
  options: T;
}

export interface PasskeySummary {
  id: string;
  createdAt: number;
}

export class PasskeyRequestError extends Error {}

@Injectable({ providedIn: 'root' })
export class PasskeyApi {
  supported(): boolean {
    return globalThis.isSecureContext === true && browserSupportsWebAuthn();
  }

  async available(signal: AbortSignal): Promise<boolean> {
    try {
      const response = await fetch('/api/passkeys/health', { cache: 'no-store', signal });
      return response.ok && (await response.json()).available === true;
    } catch {
      return false;
    }
  }

  async login(signal: AbortSignal): Promise<string> {
    const { options, requestId } = await this.post<Options<PublicKeyCredentialRequestOptionsJSON>>(
      'login/options', {}, signal,
    );
    const response = await this.ceremony(signal, () => startAuthentication({ optionsJSON: options }));
    const result = await this.post<{ customToken: string }>('login/verify', { requestId, response }, signal);
    return result.customToken;
  }

  async enroll(token: string, signal: AbortSignal): Promise<PasskeySummary[]> {
    const { options, requestId } = await this.post<Options<PublicKeyCredentialCreationOptionsJSON>>(
      'enroll/options', {}, signal, token,
    );
    const response = await this.ceremony(signal, () => startRegistration({ optionsJSON: options }));
    const result = await this.post<{ passkeys: PasskeySummary[] }>(
      'enroll/verify', { requestId, response }, signal, token,
    );
    return result.passkeys;
  }

  async list(token: string, signal: AbortSignal): Promise<PasskeySummary[]> {
    const result = await this.post<{ passkeys: PasskeySummary[] }>('list', {}, signal, token);
    return result.passkeys;
  }

  async remove(token: string, id: string, signal: AbortSignal): Promise<PasskeySummary[]> {
    const result = await this.post<{ passkeys: PasskeySummary[] }>('remove', { id }, signal, token);
    return result.passkeys;
  }

  private async ceremony<T>(signal: AbortSignal, verify: () => Promise<T>): Promise<T> {
    signal.throwIfAborted();
    const cancel = () => WebAuthnAbortService.cancelCeremony();
    signal.addEventListener('abort', cancel, { once: true });
    try {
      const response = await verify();
      signal.throwIfAborted();
      return response;
    } catch (error) {
      signal.throwIfAborted();
      const name = error instanceof Error ? (error.cause instanceof Error ? error.cause.name : error.name) : '';
      const message = name === 'NotAllowedError' || name === 'AbortError'
        ? 'Passkey verification was cancelled or the device was unavailable. Try again or use another login.'
        : 'This device couldn’t complete passkey verification. Try another device or sign-in method.';
      throw new PasskeyRequestError(message);
    } finally {
      signal.removeEventListener('abort', cancel);
    }
  }

  private async post<T>(action: string, body: object, signal: AbortSignal, token?: string): Promise<T> {
    const response = await fetch('/api/passkeys/' + action, {
      method: 'POST',
      signal,
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
      throw new PasskeyRequestError(data?.message || 'Passkey service is unavailable. Use another sign-in method.');
    }
    return data;
  }
}
