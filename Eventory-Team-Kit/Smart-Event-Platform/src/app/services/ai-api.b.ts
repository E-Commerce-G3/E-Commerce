// Agent B's AI feature calls (brief 2, 9–12, 15, 18, 19, 22–24, 29, 31). Agent A: don't edit.
import { Injectable, inject } from '@angular/core';
import { AiApi } from './ai-api';

@Injectable({ providedIn: 'root' })
export class AiApiB {
  private readonly ai = inject(AiApi);

  // Example: sellerAssistant(image: string) { return this.ai.call<SellerDraft>('seller-assistant', { image }); }
  protected get api() {
    return this.ai;
  }
}
